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
  const u = new SpeechSynthesisUtterance(zaan ? convert(text.replace(/-/g, ''), IT) : text);
  u.lang = zaan ? 'it-IT' : 'th-TH'; u.rate = .85;
  const voice = speechSynthesis.getVoices().find(v => v.lang.replace('_', '-') === u.lang);
  if (voice) u.voice = voice;
  speechSynthesis.cancel(); speechSynthesis.speak(u);
}
let d = 'TZ', engine, timer, seq = 0;
const memo = {
  get: k => { try { return localStorage.getItem('zt:' + k); } catch (e) { return null; } },
  set: (k, v) => { try { localStorage.setItem('zt:' + k, v); } catch (e) {} }
};
function show(text) {
  $('out').textContent = text;
  const za = d === 'TZ' ? text : '', src = d === 'ZT' ? $('in').value : '';
  $('script').textContent = za.replace(/\[[^\]]*\]|-/g, '');
  $('ipaOut').textContent = ipa(za); $('ipaIn').textContent = ipa(src);
}
// ถามพจนานุกรมในฐานข้อมูลสด ๆ เฉพาะคำในประโยคนี้ ไม่พึ่งข้อมูลเก่าในเครื่อง
const asked = new Set();
async function fetchExact(text) {
  const spans = new Set();
  for (const chunk of text.match(/[ก-๙]+/g) || []) {
    const cuts = [...new Intl.Segmenter('th', { granularity: 'word' }).segment(chunk)].map(s => s.index).concat(chunk.length);
    for (let i = 0; i < cuts.length; i++)
      for (let j = i + 1; j < cuts.length && j <= i + 5; j++) spans.add(chunk.slice(cuts[i], cuts[j]));
  }
  const need = [...spans].filter(s => !asked.has(s)), found = [];
  for (let i = 0; i < need.length; i += 60) {
    const part = need.slice(i, i + 60);
    const url = 'https://uhpdxwrgjfpuwmnemcyn.supabase.co/rest/v1/words?select=word,meaning&meaning=in.(' + encodeURIComponent(part.map(s => '"' + s + '"').join(',')) + ')';
    const r = await fetch(url, { headers: { apikey: 'sb_publishable_YM3IIIS_auuTgeXREytHrw_r61Yt1FO' }, signal: AbortSignal.timeout(5000) });
    if (!r.ok) return false;
    found.push(...await r.json());
    part.forEach(s => asked.add(s));
  }
  if (found.length) engine.add(found);
  return found.length > 0;
}
async function askAI(text, key, mine, create) {
  if (!navigator.onLine) { $('info').textContent += ' · ออฟไลน์'; return; }
  $('info').textContent = 'กำลังแปลด้วย AI...';
  try {
    const r = await fetch('/api/translate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ t: text, d, create }) });
    const j = await r.json();
    if (mine !== seq) return;
    if (!r.ok) throw new Error(j.error);
    show(j.out); if (!j.out.includes('[')) memo.set(key, j.out);
    $('info').textContent = j.cached ? 'จากฐานข้อมูล' : j.created ? 'สร้างคำใหม่แล้ว · รอตรวจก่อนลงพจนานุกรม' : 'แปลโดย AI · ควรตรวจทาน';
  } catch (e) {
    if (mine === seq) $('info').textContent = 'AI ใช้ไม่ได้ตอนนี้ แสดงผลจากเครื่อง';
  }
}
function run(forceAI) {
  clearTimeout(timer);
  const text = $('in').value.trim(), mine = ++seq;
  if (!engine) return;
  if (!text) { show(''); $('info').textContent = 'พร้อมแปล'; return; }
  const key = d + '|' + Zaan.squash(text), saved = memo.get(key), local = engine.translate(text, d);
  show(saved || local.out);
  $('info').textContent = saved ? 'เคยแปลแล้ว' : local.source;
  // สร้างคำใหม่เฉพาะตอนกดแปลหรือ Enter กันคำที่พิมพ์ไม่จบถูกบันทึก
  if (!saved && !local.complete && navigator.onLine && d === 'TZ') {
    timer = setTimeout(async () => {
      try { await fetchExact(text); } catch (e) {}
      if (mine !== seq) return;
      const now = engine.translate(text, d);
      show(now.out); $('info').textContent = now.source;
      if (!now.complete) askAI(text, key, mine, forceAI);
    }, forceAI ? 0 : 500);
  }
  else if (forceAI && !saved && !local.complete) askAI(text, key, mine, true);
  // รอให้พิมพ์จบก่อนค่อยเรียก AI เฉพาะเมื่อเครื่องแปลเองไม่ครบ
  else if (!saved && !local.complete) timer = setTimeout(() => askAI(text, key, mine, false), 900);
}
$('in').addEventListener('input', () => run(false));
$('ai').onclick = () => run(true);
$('in').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); run(true); } });
$('sayIn').onclick = () => speak($('in').value, d === 'ZT');
$('sayOut').onclick = () => speak($('out').textContent, d === 'TZ');
$('dir').onclick = () => {
  d = d === 'TZ' ? 'ZT' : 'TZ';
  $('from').textContent = d === 'TZ' ? 'ไทย' : 'ซาน';
  $('to').textContent = d === 'TZ' ? 'ซาน' : 'ไทย';
  const out = $('out').textContent; if (out) $('in').value = out;
  run(false);
};

function toast(text) { const t = $('toast'); t.textContent = text; t.classList.add('on'); setTimeout(() => t.classList.remove('on'), 1600); }
const count = () => { $('count').textContent = $('in').value.length + '/300'; };
$('in').addEventListener('input', count);
$('copy').onclick = () => { const v = $('out').textContent; if (v) navigator.clipboard.writeText(v).then(() => toast('คัดลอกแล้ว'), () => toast('คัดลอกไม่ได้')); };
$('paste').onclick = () => navigator.clipboard.readText().then(v => { $('in').value = v.slice(0, 300); count(); run(false); }, () => toast('กดค้างในช่องข้อความเพื่อวาง'));
$('clear').onclick = () => { $('in').value = ''; count(); run(false); $('in').focus(); };
$('share').onclick = () => { const text = $('out').textContent; if (!text) return; if (navigator.share) navigator.share({ text }).catch(() => {}); else $('copy').click(); };
let corpus, used;
window.Translator = async function () {
  try {
    corpus = corpus || await (await fetch('./zrf-corpus.json')).json();
    if (used !== database) { used = database; engine = Zaan.create(corpus, database); asked.clear(); }
    run(false);
  } catch (e) { $('info').textContent = 'โหลดคลังประโยคไม่ได้ เปิดตอนมีเน็ตหนึ่งครั้งก่อน'; }
};
})();
