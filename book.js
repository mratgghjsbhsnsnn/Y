/* พจนานุกรมแบบหนังสือ: พลิกหน้าด้วย StPageFlip (MIT) แนวนอนแสดง 2 หน้า */
(function () {
  const $ = id => document.getElementById(id);
  const collator = new Intl.Collator('en', { sensitivity: 'base' });
  const ABBR = { 'คำนาม': 'น.', 'คำกริยา': 'ก.', 'คำวิเศษณ์': 'ว.', 'คำคุณศัพท์': 'ว.', 'คำสรรพนาม': 'ส.', 'คำบุพบท': 'บ.', 'คำสันธาน': 'สัน.', 'คำอุทาน': 'อ.' };
  let list = [], source, flip, k = -2, closed = true, pages = new Map(), size, pending = 0, audio;
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
  const first = w => (String(w || '').normalize('NFD')[0] || '').toUpperCase();
  const script = w => String(w).replace(/-/g, '');

  // เสียงพลิกหน้าจากไฟล์ (Mixkit: paper slide)
  let clip, loading;
  function loadSound() {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      loading = loading || fetch('./flip.wav').then(r => r.arrayBuffer()).then(a => audio.decodeAudioData(a)).then(x => { clip = x; }).catch(() => { loading = null; });
    } catch (e) {}
  }
  function sound(cover) {
    loadSound(); if (!audio) return; audio.resume();
    if (!clip) { loading && loading.then(() => clip && sound(cover)); return; }
    const src = audio.createBufferSource(); src.buffer = clip;
    src.playbackRate.value = cover ? .75 : 1; // ปกแข็งเสียงทุ้มกว่า
    src.connect(audio.destination); src.start();
  }

  // ===== ตั้งค่าหน้าตาหนังสือ =====
  const OPTIONS = {
    paper: { label: 'กระดาษ', ครีม: ['#f6f0df', '#1d1812'], ขาว: ['#fdfcf8', '#141414'], ซีเปีย: ['#ead9b8', '#2e1f0e'], กลางคืน: ['#24221e', '#d9d2c0'] },
    desk: { label: 'พื้นหลัง', ขาว: '#ffffff', ถ่าน: '#14161c', ไม้: 'repeating-linear-gradient(92deg,#3b2618 0 3px,#442c1b 3px 7px,#372215 7px 12px)', สักหลาด: '#1f3a30', กรมท่า: '#1b2233' },
    font: { label: 'ฟอนต์', ปกติ: '"Google Sans","IBM Plex Sans Thai",sans-serif', ราชการ: '"Noto Serif Thai",Georgia,serif', โมเดิร์น: '"IBM Plex Sans Thai",system-ui,sans-serif', สารบรรณ: '"Sarabun",system-ui,sans-serif', ลายมือ: '"Charmonman",cursive' },
    scale: { label: 'ขนาด', เล็ก: 1, กลาง: 1.18, ใหญ่: 1.38 }
  };
  const prefs = { paper: 'ครีม', desk: 'ขาว', font: 'ปกติ', scale: 'เล็ก' };
  try { Object.assign(prefs, JSON.parse(localStorage.getItem('zr-book2'))); } catch (e) {}
  const value = key => OPTIONS[key][prefs[key]] ?? Object.values(OPTIONS[key])[1];
  function applyPrefs() {
    const s = $('book').style, [paper, ink] = value('paper');
    s.setProperty('--paper', paper); s.setProperty('--ink-b', ink);
    s.setProperty('--desk', value('desk')); s.setProperty('--bookfont', value('font'));
  }
  async function relayout() {
    applyPrefs(); measureSize(); if (!list.length) return;
    try { await document.fonts.load('12px ' + value('font').split(',')[0], 'กขค'); } catch (e) {}
    const at = pages.get(k) ? pages.get(k).from : 0, n = Math.max(0, k);
    pages = new Map(); pages.set(0, layout(0, 0)); if (n) pages.set(n, layout(n, at));
    build();
  }
  function panel() {
    const box = $('settings'); box.replaceChildren();
    for (const [key, group] of Object.entries(OPTIONS)) {
      const row = el('div', 'set-row'); row.append(el('span', '', group.label));
      for (const name of Object.keys(group).filter(x => x !== 'label')) {
        const btn = el('button', 'meta-chip chip-btn' + (prefs[key] === name ? ' on' : ''), name); btn.type = 'button';
        btn.onclick = () => {
          prefs[key] = name;
          try { localStorage.setItem('zr-book2', JSON.stringify(prefs)); } catch (e) {}
          panel(); relayout();
        };
        row.append(btn);
      }
      box.append(row);
    }
  }
  $('gear').onclick = () => { $('settings').hidden = !$('settings').hidden; panel(); };

  function entry(i) {
    const it = list[i], box = el('div');
    if (!i || first(list[i - 1].word) !== first(it.word)) box.append(el('div', 'letter', first(it.word)));
    const p = el('p', 'ent');
    p.append(el('span', 'z', script(it.word)), ' ', el('b', '', it.word), ' ', el('i', '', ABBR[it.type] || it.type || ''), ' ',
      String(it.meaning || '').replace(/^\s*(\([^)]*\)\s*)?([ก-ฮ]{1,3}\.\s*)?/, ''));
    box.append(p); return box;
  }
  function shell(n) {
    const page = el('div', 'pg ' + (n % 2 ? 'odd' : 'even'));
    const run = el('div', 'run'), cols = el('div', 'cols');
    cols.append(el('div', 'col'), el('div', 'col'));
    const inner = el('div', 'pi'); inner.append(run, cols, el('div', 'folio', n + 1)); page.append(inner);
    return page;
  }
  // จัดคำลงหน้า: จากต้นหน้าไปข้างหน้า หรือจากท้ายหน้าย้อนกลับ
  function layout(n, at, backward) {
    const page = shell(n), cols = [...page.querySelectorAll('.col')];
    $('measure').replaceChildren(page);
    let i = at;
    for (const col of backward ? cols.slice().reverse() : cols) {
      while (backward ? i > 0 : i < list.length) {
        const node = entry(backward ? i - 1 : i);
        backward ? col.prepend(node) : col.append(node);
        if (col.scrollHeight > col.clientHeight + 1 && col.children.length > 1) { node.remove(); break; }
        i += backward ? -1 : 1;
      }
    }
    const from = backward ? i : at, to = backward ? at : i;
    if (to > from) {
      const run = page.querySelector('.run'), guide = x => { const s = el('span'); s.append(el('span', 'z', script(x.word)), ' ' + x.word); return s; };
      run.append(guide(list[from]), guide(list[to - 1]));
      const L = first(list[from].word), tab = el('div', 'thumb', L);
      tab.style.top = 8 + (Math.max(0, L.charCodeAt(0) - 65) % 26) * 3.2 + '%';
      page.append(tab);
    }
    page.remove(); return { from, to, page };
  }
  function get(n) {
    if (!pages.has(n)) {
      const prev = pages.get(n - 1), next = pages.get(n + 1);
      if (prev) pages.set(n, layout(n, prev.to));
      else if (next) pages.set(n, layout(n, next.from, true));
    }
    return pages.get(n);
  }
  function special(n) {
    const page = el('div', 'pg front'), inner = el('div', 'pi');
    page.append(inner);
    if (n === -2) inner.append(el('div', 'z big', 'Zarephia'), el('h2', '', 'พจนานุกรมฉบับซาราซาคสกุล'), el('p', '', 'ภาษาซาน – ภาษาไทย'), el('p', '', list.length.toLocaleString() + ' คำ'));
    else inner.append(el('h3', '', 'อักษรย่อ'), ...['น. คำนาม', 'ก. คำกริยา', 'ว. คำวิเศษณ์ / คุณศัพท์', 'ส. คำสรรพนาม', 'บ. คำบุพบท', 'สัน. คำสันธาน', 'อ. คำอุทาน'].map(x => el('p', '', x)),
      el('p', '', 'คำตั้งเรียงตามอักษรโรมันกำกับ อักษรซานอยู่หน้าสุดของทุกคำ'));
    return page;
  }

  const landscape = () => innerWidth > innerHeight;
  function measureSize() {
    const two = landscape(), availW = innerWidth - 24, availH = innerHeight - 76;
    let h = availH, w = h * .68;
    if (w * (two ? 2 : 1) > availW) { w = availW / (two ? 2 : 1); h = Math.min(availH, w / (two ? .62 : .56)); }
    size = { w: Math.floor(w), h: Math.floor(h), two };
    const book = $('book');
    book.style.setProperty('--pw', size.w + 'px'); book.style.setProperty('--ph', size.h + 'px');
    book.style.setProperty('--fs', Math.max(8.5, Math.min(12, size.w / 40)) * value('scale') + 'px');
  }
  function build() {
    if (flip) { try { flip.destroy(); } catch (e) {} }
    if (size.two && k % 2) k -= 1;
    const start = Math.max(-2, k - 2), cover = el('div', 'pg cover'), nodes = [cover];
    cover.dataset.density = 'hard';
    const title = el('div', 'pi'); title.append(el('b', '', 'พจนานุกรม'), el('span', '', 'ฉบับซาราซาคสกุล')); cover.append(title);
    if (k >= 0) get(k);
    for (let n = start; n <= k + 3; n++) {
      if (n < 0) { nodes.push(special(n)); continue; }
      const p = get(n);
      nodes.push(p ? p.page.cloneNode(true) : shell(n));
    }
    const index = closed ? 0 : 1 + k - start;
    const host = el('div'); host.id = 'flipHost';
    host.style.width = size.w * (size.two ? 2 : 1) + 'px'; host.style.height = size.h + 'px';
    const root = el('div'); host.append(root); $('stage').replaceChildren(host);
    flip = new St.PageFlip(root, { width: size.w, height: size.h, size: 'fixed', showCover: true, usePortrait: true,
      flippingTime: 900, drawShadow: true, maxShadowOpacity: .55, startPage: index, mobileScrollSupport: false });
    flip.loadFromHTML(nodes);
    let now = index;
    flip.on('flip', e => { now = e.data; });
    flip.on('changeState', e => {
      if (e.data === 'flipping') sound(closed);
      if (e.data !== 'read' || now === index) return;
      if (now === 0) closed = true;
      else { k = closed ? -2 : k + now - index; closed = false; }
      pending = setTimeout(build, 30);
    });
    host.classList.toggle('shut', closed);
    $('pageNo').textContent = closed ? 'แตะปกเพื่อเปิด' : k < 0 ? 'หน้าแรก' : 'หน้า ' + (k + 1);
    if (!closed && k >= 0 && pages.get(k)) $('jump').value = first(list[Math.min(pages.get(k).from, list.length - 1)].word);
    setTimeout(zoom, 150);
  }
  function prepare() {
    if (source === database) return;
    source = database; list = database.slice().sort((a, b) => collator.compare(a.word, b.word));
    pages = new Map(); pages.set(0, layout(0, 0)); k = -2; closed = true;
    $('jump').replaceChildren(...[...new Set(list.map(x => first(x.word)))].map(c => el('option', '', c)));
  }
  function open() {
    $('book').hidden = false; applyPrefs(); loadSound(); measureSize();
    if (!database.length) { $('pageNo').textContent = 'กำลังโหลดคำศัพท์ ปิดแล้วเปิดใหม่อีกครั้ง'; return; }
    source = null;
    // ถ้าพังให้บอกสาเหตุบนจอ ไม่ปล่อยให้จอว่าง
    try {
      if (!window.St) throw new Error('ไม่พบไฟล์ page-flip.js');
      prepare(); build();
    } catch (e) { $('stage').textContent = 'เปิดหนังสือไม่ได้: ' + e.message; }
  }
  function jump(letter) {
    const at = list.findIndex(x => first(x.word) === letter); if (at < 0) return;
    let n = Math.round(at / Math.max(1, pages.get(0) ? pages.get(0).to : 30)); if (size.two) n -= n % 2;
    if (!at) n = 0;
    pages = new Map(); if (n) pages.set(0, layout(0, 0));
    pages.set(n, layout(n, at)); k = n; closed = false; sound(); build();
  }
  // แว่นขยาย (ภาพเรนเดอร์จากโมเดล 3D): ลากที่เลนส์หรือด้ามได้ แตะสองครั้งเพื่อเก็บ
  const SIZE = 255, C = SIZE * .35, R = SIZE * .25; // จุดกลางเลนส์และรัศมีในภาพ
  let lensAt = null, grab = null;
  function zoom() {
    const lens = $('lens'), host = $('flipHost');
    if (lens.hidden || !host) return;
    const copy = host.cloneNode(true); copy.removeAttribute('id'); copy.classList.add('lens-copy');
    $('lensView').replaceChildren(copy);
    const r = host.getBoundingClientRect();
    lensAt = lensAt || { x: r.left + r.width * .5, y: r.top + r.height * .4 };
    move(lensAt.x, lensAt.y);
  }
  function move(x, y) {
    const lens = $('lens'), host = $('flipHost'), copy = $('lensView').firstChild; if (!host || !copy) return;
    const r = host.getBoundingClientRect();
    x = Math.max(r.left, Math.min(r.right, x)); y = Math.max(r.top, Math.min(r.bottom, y));
    lensAt = { x, y };
    lens.style.left = x - C + 'px'; lens.style.top = y - C + 'px';
    copy.style.transform = `translate(${R - (x - r.left) * 1.9}px, ${R - (y - r.top) * 1.9}px) scale(1.9)`;
  }
  for (const part of [$('lensView'), $('lensGrip')]) {
    part.addEventListener('pointerdown', e => { grab = { dx: lensAt.x - e.clientX, dy: lensAt.y - e.clientY }; part.setPointerCapture(e.pointerId); });
    part.addEventListener('pointermove', e => { if (grab) move(e.clientX + grab.dx, e.clientY + grab.dy); });
    part.addEventListener('pointerup', () => { grab = null; });
    part.addEventListener('pointercancel', () => { grab = null; });
  }
  const putAway = () => { $('lens').hidden = true; $('magnify').classList.remove('on'); };
  $('lensView').addEventListener('dblclick', putAway);
  $('magnify').onclick = () => {
    if (!$('lens').hidden) return putAway();
    $('lens').hidden = false; $('magnify').classList.add('on'); lensAt = null; zoom();
  };
  $('next').onclick = () => { if (flip && (closed || k < 0 || (pages.get(k) && pages.get(k).to < list.length))) flip.flipNext(); };
  $('prev').onclick = () => { if (flip && !closed) flip.flipPrev(); };
  $('jump').onchange = e => jump(e.target.value);
  $('closeBook').onclick = () => { location.hash = ''; };
  let timer;
  addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(() => {
    if ($('book').hidden || !list.length) return;
    const old = size; measureSize();
    if (old && old.w === size.w && old.h === size.h) return;
    // ขนาดหน้าเปลี่ยน จัดหน้าใหม่จากคำเดิม
    const at = pages.get(k) ? pages.get(k).from : 0, n = Math.max(0, k);
    pages = new Map(); pages.set(0, layout(0, 0)); if (n) pages.set(n, layout(n, at));
    build();
  }, 250); });
  window.Book = {
    show() { if ($('book').hidden) open(); },
    hide() { clearTimeout(pending); $('book').hidden = true; $('settings').hidden = true; putAway(); }
  };
})();
