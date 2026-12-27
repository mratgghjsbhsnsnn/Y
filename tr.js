/* หน้าแปลภาษา (อยู่ในหน้าเดียวกับพจนานุกรม) */
(function () {
const $ = id => document.getElementById('tr-' + id);
const IPA = { th:'θ', dh:'ð', ll:'ɬ', a:'a', b:'b', c:'t͡s', d:'d', e:'e', f:'f', g:'ɡ', h:'h', i:'i', j:'j', k:'kʰ', l:'l', m:'m', n:'n', o:'o', p:'pʰ', q:'q', r:'ʁ', 'ř':'r', s:'s', 'š':'ʂ', t:'tʰ', u:'u', v:'v', w:'w', x:'χ', y:'ɯ', z:'z', 'ž':'ʐ', 'ä':'æ', 'ö':'ø', 'ü':'y', 'â':'ã', 'ê':'ẽ', 'î':'ĩ', 'ô':'õ', 'û':'ũ' };
// ปรับตัวสะกดให้เสียงอิตาลีอ่านได้ใกล้ที่สุด
const IT = { th:'t', dh:'d', ll:'l', c:'z', 'š':'sci', 'ž':'gi', j:'i', k:'c', q:'c', x:'c', 'ř':'rr', w:'u', y:'u', 'ä':'e', 'ö':'eu', 'ü':'iu', 'â':'a', 'ê':'e', 'î':'i', 'ô':'o', 'û':'u' };
const convert = (text, map) => text.normalize('NFC').toLowerCase().replace(/th|dh|ll|./g, c => map[c] ?? c);
const ipa = text => text.trim() ? '/' + text.trim().split(/\s+/).map(w => w[0] === '[' ? w : 'ˈ' + convert(w.replace(/-/g, '.'), IPA)).join(' ') + '/' : '';
function speak(text, zaan) {
  if (!text.trim() || !window.speechSynthesis) return;
  speechSynthesis.cancel();
  const lang = zaan ? 'it-IT' : 'th-TH', voice = speechSynthesis.getVoices().find(v => v.lang.replace('_', '-') === lang);
  const said = zaan ? convert(text.replace(/-/g, ''), IT) : text;
  // ข้อความยาวต้องแบ่งอ่านเป็นท่อน ไม่งั้นเสียงจะตัดกลางคัน
  for (const part of said.match(/[\s\S]{1,160}(?=\s|$)|[\s\S]{1,160}/g)) {
    const u = new SpeechSynthesisUtterance(part); u.lang = lang; u.rate = .85; if (voice) u.voice = voice;
    speechSynthesis.speak(u);
  }
}
let d = 'TZ', engine, corpus, used, timer, seq = 0;
const SPLIT = /([ \t.,!?;:()"“”ฯ…]+)/; // แบ่งท่อนแต่เก็บเว้นวรรคและเครื่องหมายไว้
const unknownIn = new Set();
// แปลทีละบรรทัด: ตรงกับคลังประโยคทั้งบรรทัดก่อน ไม่งั้นตัดคำทีละท่อน
function translateLine(line) {
  if (!line.trim()) return '';
  const whole = engine.translate(line, d);
  if (!whole.parts.length) return whole.out;
  const pieces = d === 'TZ' ? line.split(SPLIT) : [line];
  return pieces.map((piece, i) => {
    if (i % 2) return piece.replace(/[ \t]+/g, ' ');
    if (!piece) return '';
    const res = engine.translate(piece, d);
    if (!res.parts.length) return res.out;
    return res.parts.map(p => { if (p.out) return p.out; unknownIn.add(p.src); return p.src; }).join(' ');
  }).join('').trim();
}
function show() {
  const text = $('in').value;
  unknownIn.clear();
  const out = text.trim() ? text.split('\n').map(translateLine).join('\n') : '';
  const za = d === 'TZ' ? out : '';
  // คำที่ไม่มีในพจนานุกรมไม่เอาไปแสดงเป็นอักษรซานหรือคำอ่าน
  const known = za.replace(/[ก-๙]+/g, '…');
  $('out').textContent = out;
  $('script').textContent = known.replace(/-/g, '');
  $('ipaOut').textContent = ipa(known.replace(/…/g, ''));
  $('ipaIn').textContent = d === 'ZT' ? ipa(text) : '';
  const miss = [...unknownIn];
  $('info').textContent = !out ? 'พร้อมแปล' : miss.length ? 'ยังไม่มีในพจนานุกรม: ' + miss.slice(0, 8).join(', ') + (miss.length > 8 ? ` และอีก ${miss.length - 8} คำ` : '') : 'แปลครบทุกคำ';
  return miss;
}
// ถามพจนานุกรมในฐานข้อมูลเฉพาะท่อนที่ยังมีคำไม่รู้จัก
const asked = new Set();
async function fetchExact(missing) {
  const spans = new Set(), chunks = ($('in').value.match(/[ก-๙]+/g) || []).filter(c => missing.some(m => c.includes(m)));
  for (const chunk of new Set(chunks)) {
    const cuts = [...new Intl.Segmenter('th', { granularity: 'word' }).segment(chunk)].map(s => s.index).concat(chunk.length);
    for (let i = 0; i < cuts.length; i++)
      for (let j = i + 1; j < cuts.length && j <= i + 5; j++) spans.add(chunk.slice(cuts[i], cuts[j]));
  }
  const need = [...spans].filter(s => !asked.has(s)), found = [];
  const one = async part => {
    const url = 'https://uhpdxwrgjfpuwmnemcyn.supabase.co/rest/v1/words?select=word,meaning&meaning=in.(' + encodeURIComponent(part.map(s => '"' + s + '"').join(',')) + ')';
    const r = await fetch(url, { headers: { apikey: 'sb_publishable_YM3IIIS_auuTgeXREytHrw_r61Yt1FO' }, signal: AbortSignal.timeout(8000) });
    if (!r.ok) return;
    found.push(...await r.json()); part.forEach(s => asked.add(s));
  };
  const parts = [];
  for (let i = 0; i < need.length; i += 60) parts.push(need.slice(i, i + 60));
  for (let i = 0; i < parts.length; i += 6) await Promise.all(parts.slice(i, i + 6).map(one));
  if (found.length) engine.add(found);
  return found.length > 0;
}
function run(now) {
  clearTimeout(timer);
  const mine = ++seq;
  if (!engine) return;
  timer = setTimeout(async () => {
    const miss = show();
    if (!miss.length || d !== 'TZ' || !navigator.onLine) return;
    try { if (await fetchExact(miss) && mine === seq) show(); } catch (e) {}
  }, now ? 0 : Math.min(600, 80 + $('in').value.length / 20));
}
function toast(text) { const t = $('toast'); t.textContent = text; t.classList.add('on'); setTimeout(() => t.classList.remove('on'), 1600); }
function grow() {
  const box = $('in');
  $('count').textContent = box.value.length.toLocaleString() + ' ตัวอักษร';
  box.style.height = 'auto'; box.style.height = box.scrollHeight + 'px';
}
function setInput(text) { $('in').value = text; grow(); run(true); }
$('in').addEventListener('input', () => { grow(); run(false); });
$('ai').onclick = () => run(true);
$('sayIn').onclick = () => speak($('in').value, d === 'ZT');
$('sayOut').onclick = () => speak($('out').textContent, d === 'TZ');
$('dir').onclick = () => {
  const out = $('out').textContent;
  d = d === 'TZ' ? 'ZT' : 'TZ';
  $('from').textContent = d === 'TZ' ? 'ไทย' : 'ซาน';
  $('to').textContent = d === 'TZ' ? 'ซาน' : 'ไทย';
  setInput(out || $('in').value);
};
$('copy').onclick = () => { const v = $('out').textContent; if (v) navigator.clipboard.writeText(v).then(() => toast('คัดลอกแล้ว'), () => toast('คัดลอกไม่ได้')); };
$('paste').onclick = () => navigator.clipboard.readText().then(setInput, () => toast('กดค้างในช่องข้อความเพื่อวาง'));
$('clear').onclick = () => { setInput(''); $('in').focus(); };
$('share').onclick = () => { const text = $('out').textContent; if (!text) return; if (navigator.share) navigator.share({ text }).catch(() => {}); else $('copy').click(); };
window.Translator = async function () {
  try {
    corpus = corpus || await (await fetch('./zrf-corpus.json')).json();
    if (used !== database) { used = database; engine = Zaan.create(corpus, database); asked.clear(); }
    run(true);
  } catch (e) { $('info').textContent = 'โหลดคลังประโยคไม่ได้ เปิดตอนมีเน็ตหนึ่งครั้งก่อน'; }
};
})();
