/* พจนานุกรมแบบหนังสือ: ปก เสียงเปิด และจัดหน้าสองคอลัมน์ */
(function () {
  const $ = id => document.getElementById(id);
  const collator = new Intl.Collator('en', { sensitivity: 'base' });
  let list = [], source = null, start = 0, end = 0, audio, trail = [];
  function noise(dur, freq, vol, delay = 0) {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      audio.resume();
      const buf = audio.createBuffer(1, audio.sampleRate * dur, audio.sampleRate), data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / data.length) ** 2;
      const src = audio.createBufferSource(), filter = audio.createBiquadFilter(), gain = audio.createGain();
      src.buffer = buf; filter.type = 'bandpass'; filter.frequency.value = freq; filter.Q.value = .7; gain.gain.value = vol;
      src.connect(filter).connect(gain).connect(audio.destination); src.start(audio.currentTime + delay);
    } catch (e) {}
  }
  const first = w => String(w || '').normalize('NFD')[0].toUpperCase();
  function el(tag, cls, text) { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; }
  function entry(i) {
    const it = list[i], box = el('div');
    if (!i || first(list[i - 1].word) !== first(it.word)) box.append(el('div', 'letter', first(it.word)));
    const short = { 'คำนาม': 'น.', 'คำกริยา': 'ก.', 'คำวิเศษณ์': 'ว.', 'คำคุณศัพท์': 'ว.', 'คำสรรพนาม': 'ส.', 'คำบุพบท': 'บ.', 'คำสันธาน': 'สัน.', 'คำอุทาน': 'อ.' }[it.type] || it.type || '';
    const p = el('p', 'ent');
    p.append(el('b', '', it.word), ' ', el('span', 'z', String(it.word).replace(/-/g, '')), ' ', el('i', '', short), ' ',
      String(it.meaning || '').replace(/^\s*(\([^)]*\)\s*)?([ก-ฮ]{1,3}\.\s*)?/, ''));
    box.append(p); return box;
  }
  const full = c => c.scrollHeight > c.clientHeight + 1;
  function draw(from) {
    start = Math.max(0, Math.min(from, list.length - 1)); let i = start;
    for (const col of [$('col1'), $('col2')]) {
      col.textContent = '';
      while (i < list.length) {
        const n = entry(i); col.append(n);
        if (full(col) && col.children.length > 1) { n.remove(); break; }
        i++;
      }
    }
    end = i; label();
  }
  // ย้อนกลับ: เติมจากท้ายขึ้นมาจนเต็มสองคอลัมน์ แล้วจัดหน้าใหม่จากคำแรก
  function back() {
    let i = start;
    for (const col of [$('col2'), $('col1')]) {
      col.textContent = '';
      while (i > 0) {
        const n = entry(i - 1); col.prepend(n);
        if (full(col) && col.children.length > 1) { n.remove(); break; }
        i--;
      }
    }
    draw(i);
  }
  function label() {
    if (!list.length) return;
    $('runL').textContent = list[start].word; $('runR').textContent = list[end - 1].word;
    $('pageNo').textContent = `คำที่ ${(start + 1).toLocaleString()}–${end.toLocaleString()}`;
    $('jump').value = first(list[start].word);
  }
  function turn(dir) {
    if ((dir > 0 && end >= list.length) || (dir < 0 && start === 0)) return;
    const s = document.querySelector('.sheet'); s.classList.remove('flip', 'flipb'); void s.offsetWidth;
    s.classList.add(dir > 0 ? 'flip' : 'flipb'); noise(.3, 2600, .35);
    if (dir > 0) { trail.push(start); draw(end); }
    else if (trail.length) draw(trail.pop());
    else back();
  }
  function prepare() {
    if (source === database && list.length) return;
    source = database; list = database.slice().sort((a, b) => collator.compare(a.word, b.word));
    $('jump').textContent = '';
    for (const c of new Set(list.map(x => first(x.word)))) $('jump').append(el('option', '', c));
    start = 0; trail = [];
  }
  window.Book = {
    show() { $('book').hidden = false; $('book').classList.remove('open'); },
    hide() { $('book').hidden = true; }
  };
  $('cover').onclick = () => {
    if (!database.length) { $('coverHint').textContent = 'กำลังโหลดคำศัพท์ แตะอีกครั้งในอีกสักครู่'; return; }
    noise(1.1, 900, .5); noise(.5, 3000, .3, .35); noise(.2, 120, .9, 1.1);
    prepare(); draw(start); $('book').classList.add('open');
  };
  $('next').onclick = () => turn(1); $('prev').onclick = () => turn(-1);
  $('jump').onchange = e => { trail = []; draw(list.findIndex(x => first(x.word) === e.target.value)); noise(.45, 2200, .35); };
  $('closeBook').onclick = () => { noise(.25, 150, .8); location.hash = ''; };
  let x = null;
  $('book').addEventListener('touchstart', e => { x = e.touches[0].clientX; }, { passive: true });
  $('book').addEventListener('touchend', e => {
    const dx = x === null ? 0 : e.changedTouches[0].clientX - x; x = null;
    if ($('book').classList.contains('open') && Math.abs(dx) > 50) turn(dx < 0 ? 1 : -1);
  });
  addEventListener('resize', () => { if (!$('book').hidden && list.length) { trail = []; draw(start); } });
})();
