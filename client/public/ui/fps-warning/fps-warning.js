// Siam Legends Online · FPS warning popup (no dependencies)
// Usage:
//   const warn = FpsWarning.create({
//     getFps: () => game.loop.actualFps,          // live FPS for the dial
//     crowded: () => nearbyPlayers() > 15,         // pre-tick "hide others' skills" when busy
//     onApply: ({ lowQuality, cap30, hideOthers }) => { /* write to settings + apply */ },
//     onMuteToday: () => { /* save "don't warn again today" */ },
//   });
(function (global) {
  const SVG = 'http://www.w3.org/2000/svg';
  const CHECK = '<svg width="12" height="12" viewBox="0 0 12 12"><path d="M2 6.5l2.6 2.5L10 3" fill="none" stroke="#6e1417" stroke-width="2.4" stroke-linecap="round"/></svg>';
  const TILES = [
    { k: 'lowQuality', title: 'ภาพแบบเบา', sub: 'ตั้งรายละเอียดเป็นต่ำ เหมาะกับมือถือและ iPad', gain: 14,
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="#fbe6a0" stroke-width="2" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="1"/><path d="M4 17l5-6 4 4 3-3 4 5"/><circle cx="16" cy="9" r="1.6" fill="#fbe6a0"/></svg>' },
    { k: 'cap30', title: 'ล็อก 30 FPS', sub: 'เครื่องเย็นลง แบตอยู่นานขึ้นเกือบเท่าตัว', gain: 8,
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="#fbe6a0" stroke-width="2" stroke-linejoin="round"><rect x="3" y="7" width="16" height="10" rx="1.5"/><path d="M21 10.5v3"/><path d="M6 10v4M9.5 10v4" stroke-linecap="round"/></svg>' },
    { k: 'hideOthers', title: 'ซ่อนสกิลคนอื่น', sub: 'ลื่นขึ้นมากตอนบอสโลกหรือคนเยอะ', gain: 12,
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="#fbe6a0" stroke-width="2" stroke-linecap="round"><circle cx="8" cy="8" r="3"/><path d="M3 19c0-3 2.2-5 5-5s5 2 5 5"/><circle cx="16.5" cy="9" r="2.5"/><path d="M14 14.5c.8-.3 1.6-.5 2.5-.5 2.5 0 4.5 1.8 4.5 4.5"/><path d="M3 3l18 18" stroke="#ffd66b"/></svg>' },
  ];
  const DIAL = `<svg class="fpsw-dial" viewBox="0 0 120 120" aria-hidden="true">
    <defs><linearGradient id="fpsw-ring" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbe6a0"/><stop offset=".5" stop-color="#c8932f"/><stop offset="1" stop-color="#e9bd55"/></linearGradient>
    <radialGradient id="fpsw-disk" cx=".4" cy=".35"><stop offset="0" stop-color="#c9382c"/><stop offset="1" stop-color="#5e1012"/></radialGradient></defs>
    <circle cx="60" cy="60" r="57" fill="#7a4d14"/><circle cx="60" cy="60" r="54" fill="url(#fpsw-ring)"/><circle cx="60" cy="60" r="47" fill="url(#fpsw-disk)"/>
    <g data-arcs fill="none" stroke-width="7"></g><g data-ticks stroke="#fbe6a0" stroke-width="1.6" stroke-linecap="round"></g>
    <g data-needle><path d="M60 60L60 22" stroke="#fff6cf" stroke-width="3" stroke-linecap="round"/></g>
    <circle cx="60" cy="60" r="5" fill="#fbe6a0" stroke="#7a4d14" stroke-width="1.5"/>
    <text data-num x="60" y="88" text-anchor="middle" font-family="Sarabun,system-ui" font-weight="800" font-size="20" fill="#fbe6a0">0</text>
    <text x="60" y="101" text-anchor="middle" font-family="Sarabun,system-ui" font-weight="700" font-size="9" fill="#efd9a8" letter-spacing="1">FPS</text></svg>`;

  function create(opt = {}) {
    const root = document.createElement('div');
    root.className = 'fpsw'; root.hidden = true;
    root.innerHTML = `<div class="fpsw-dim"></div>
    <div class="fpsw-pop" role="dialog" aria-modal="true" aria-labelledby="fpsw-ttl">
     <div class="fpsw-fr"><div class="fpsw-cream"></div>
      <div class="fpsw-body">
       <div class="fpsw-lay">
        <div class="fpsw-dialbox">${DIAL}<span class="fpsw-dlabel">ภาพกระตุก</span></div>
        <div class="fpsw-main">
         <p class="fpsw-head">เครื่องเริ่มทำงานหนัก เลือกสิ่งที่อยากปรับ แล้วกดใช้ได้ทันที</p>
         <div class="fpsw-tiles">${TILES.map(t => `<button class="fpsw-tile" role="switch" aria-checked="false" data-k="${t.k}"><span class="fpsw-ico">${t.icon}</span><span><span class="fpsw-tt">${t.title}</span><span class="fpsw-ts">${t.sub}</span></span><span class="fpsw-seal">${CHECK}</span></button>`).join('')}</div>
        </div>
       </div>
       <div class="fpsw-div"></div>
       <div class="fpsw-foot">
        <label class="fpsw-chk"><input type="checkbox" data-mute> ไม่ต้องเตือนอีกวันนี้</label>
        <div class="fpsw-btns"><button class="fpsw-btn is-primary" data-apply></button><button class="fpsw-btn" data-later>ไว้ทีหลัง</button></div>
       </div>
       <p class="fpsw-note" aria-live="polite"></p>
      </div>
      <div class="fpsw-plaque" id="fpsw-ttl">ภาพเริ่มกระตุก</div>
      <button class="fpsw-x" aria-label="ปิด"></button>
     </div>
    </div>`;
    (opt.mount || document.body).appendChild(root);
    const q = s => root.querySelector(s), tiles = [...root.querySelectorAll('.fpsw-tile')];
    const ang = v => (-135 + Math.min(60, Math.max(0, v)) / 60 * 270) * Math.PI / 180;
    const pt = (a, r) => [60 + r * Math.sin(a), 60 - r * Math.cos(a)];
    [[0, 24.5, '#ff6a55'], [25.5, 44.5, '#ffc24a'], [45.5, 60, '#5fd08a']].forEach(([v0, v1, c]) => {
      const a = ang(v0), b = ang(v1), [x0, y0] = pt(a, 40), [x1, y1] = pt(b, 40), p = document.createElementNS(SVG, 'path');
      p.setAttribute('d', `M${x0} ${y0}A40 40 0 ${b - a > Math.PI ? 1 : 0} 1 ${x1} ${y1}`); p.setAttribute('stroke', c); q('[data-arcs]').appendChild(p);
    });
    for (let v = 0; v <= 60; v += 10) {
      const a = ang(v), [x0, y0] = pt(a, 30), [x1, y1] = pt(a, 34), l = document.createElementNS(SVG, 'line');
      l.setAttribute('x1', x0); l.setAttribute('y1', y0); l.setAttribute('x2', x1); l.setAttribute('y2', y1); q('[data-ticks]').appendChild(l);
    }
    let shown = 0, raf = 0, applied = false, timer = 0;
    function draw() {
      const target = opt.getFps ? opt.getFps() : 30;
      shown += (target - shown) * 0.12;
      q('[data-needle]').setAttribute('transform', `rotate(${-135 + Math.min(60, shown) / 60 * 270} 60 60)`);
      q('[data-num]').textContent = Math.round(shown);
      raf = requestAnimationFrame(draw);
    }
    const picked = () => tiles.filter(t => !t.hidden && t.getAttribute('aria-checked') === 'true');
    function refresh() {
      const n = picked().length, b = q('[data-apply]');
      b.textContent = n ? `ใช้ ${n} อย่างที่เลือก` : 'ยังไม่ได้เลือก'; b.disabled = !n || applied;
    }
    tiles.forEach(t => t.addEventListener('click', () => {
      if (applied) return;
      t.setAttribute('aria-checked', t.getAttribute('aria-checked') === 'true' ? 'false' : 'true'); refresh();
    }));
    q('[data-apply]').addEventListener('click', () => {
      const sel = picked(); if (!sel.length) return;
      const choice = { lowQuality: false, cap30: false, hideOthers: false };
      sel.forEach(t => choice[t.dataset.k] = true);
      applied = true; refresh();
      opt.onApply && opt.onApply(choice);
      q('.fpsw-dlabel').textContent = 'ลื่นแล้ว'; q('.fpsw-dlabel').classList.add('is-good');
      q('.fpsw-plaque').textContent = 'ปรับเรียบร้อย';
      q('.fpsw-note').textContent = `ปรับแล้ว ${sel.length} อย่าง เปลี่ยนกลับได้ที่ ตั้งค่า แล้วเลือก ภาพ`;
      clearTimeout(timer); timer = setTimeout(close, 2600);
    });
    function close() {
      if (q('[data-mute]').checked && opt.onMuteToday) opt.onMuteToday();
      root.classList.add('is-out');
      setTimeout(() => { root.hidden = true; cancelAnimationFrame(raf); }, 300);
    }
    q('[data-later]').addEventListener('click', close);
    q('.fpsw-x').addEventListener('click', close);
    root.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
    function open() {
      applied = false; clearTimeout(timer); root.classList.remove('is-out'); root.hidden = false;
      q('.fpsw-dlabel').textContent = 'ภาพกระตุก'; q('.fpsw-dlabel').classList.remove('is-good');
      q('.fpsw-plaque').textContent = 'ภาพเริ่มกระตุก'; q('.fpsw-note').textContent = ''; q('[data-mute]').checked = false;
      const pre = { lowQuality: true, cap30: true, hideOthers: !!(opt.crowded && opt.crowded()) };
      const done = opt.already ? opt.already() : {};   // ข้อที่ผู้เล่นตั้งไว้แล้ว = ซ่อนการ์ดใบนั้น · ติ๊กไว้ก่อนเฉพาะข้อที่ยังไม่ได้ตั้ง (Siam Legends 2026-10-30)
      tiles.forEach(t => { const k = t.dataset.k; t.hidden = !!done[k]; t.setAttribute('aria-checked', String(!done[k] && pre[k])); });
      shown = opt.getFps ? opt.getFps() : 30; refresh();
      cancelAnimationFrame(raf); raf = requestAnimationFrame(draw);
      q('[data-apply]').focus({ preventScroll: true });
    }
    return { open, close, el: root };
  }
  global.FpsWarning = { create };
})(window);
