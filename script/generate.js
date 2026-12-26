/* สร้างประโยคพื้นฐานวันละ 7,000–10,000 ประโยค
 * AI คิดเฉพาะประโยคภาษาไทย ส่วนคำซานเครื่องของเราแปลเองจากคลังและพจนานุกรม AI จึงแต่งคำซานเองไม่ได้ */
const Zaan = require('../translator.js');
const corpus = require('../zrf-corpus.json');
const URL_ = process.env.SUPABASE_URL || 'https://uhpdxwrgjfpuwmnemcyn.supabase.co';
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const AI = process.env.OPENROUTER_API_KEY;
const TARGET = 8000, MAX_TOTAL = 400000; // เป้าต่อวัน และเพดานรวม กันฐานข้อมูลเต็ม

async function db(path, options = {}) {
  const headers = { apikey: KEY, 'Content-Type': 'application/json', ...options.headers };
  if (KEY.startsWith('ey')) headers.Authorization = 'Bearer ' + KEY;
  const r = await fetch(URL_ + '/rest/v1/' + path, { ...options, headers });
  if (!r.ok) throw new Error('db ' + r.status + ' ' + await r.text());
  return r;
}
const pick = a => a[Math.floor(Math.random() * a.length)];

async function main() {
  if (!KEY) throw new Error('ไม่มี SUPABASE_SERVICE_ROLE_KEY');
  const head = await db('sentences?select=k', { method: 'HEAD', headers: { Prefer: 'count=exact' } });
  const total = Number(head.headers.get('content-range').split('/')[1]) || 0;
  if (total >= MAX_TOTAL) return console.log('ถึงเพดานแล้ว', total);

  const words = [];
  for (let from = 0; ; from += 1000) {
    const page = await (await db(`words?select=word,meaning&order=seq&offset=${from}&limit=1000`)).json();
    words.push(...page);
    if (page.length < 1000) break;
  }
  const engine = Zaan.create(corpus, words);
  let added = 0;

  // บันทึก โดยนับเฉพาะประโยคที่ยังไม่เคยมี
  async function save(sentences, source) {
    const rows = new Map();
    for (const th of sentences) {
      const parts = th.trim().split(/\s+/).map(w => engine.translate(w, 'TZ'));
      if (parts.length < 2 || parts.length > 8 || parts.some(p => !p.complete || p.parts.length > 1)) continue;
      const za = parts.map(p => p.out).join(' '), k = Zaan.squash(th);
      rows.set(k, { k, zk: Zaan.squash(za), th: th.trim(), za, source });
    }
    const list = [...rows.values()].slice(0, 10000 - added);
    for (let i = 0; i < list.length; i += 500) {
      const r = await db('sentences?on_conflict=k&select=k', { method: 'POST',
        headers: { Prefer: 'resolution=ignore-duplicates,return=representation' }, body: JSON.stringify(list.slice(i, i + 500)) });
      added += (await r.json()).length;
    }
  }

  // 1) ให้ AI ฟรีแต่งประโยคไทยที่ฟังเป็นธรรมชาติ
  for (let call = 0, fails = 0; AI && call < 45 && fails < 5 && added < TARGET; call++) {
    const sample = Array.from({ length: 150 }, () => pick(engine.thaiWords));
    try {
      const r = await fetch('https://openrouter.ai/api/v1/chat/completions', { method: 'POST',
        headers: { Authorization: 'Bearer ' + AI, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: 'openrouter/free', max_tokens: 8000, messages: [{ role: 'user', content:
          'แต่งประโยคไทยพื้นฐานที่มีความหมายสมเหตุสมผล 200 ประโยค บรรทัดละประโยค เว้นวรรคระหว่างคำ ห้ามใส่เลขข้อ ใช้เฉพาะคำเหล่านี้: ' +
          [...new Set(['ฉัน', 'เขา', 'เธอ', 'เรา', 'ไม่', 'จะ', 'กำลัง', 'วันนี้', 'พรุ่งนี้', 'ใน', ...sample])].join(' ') }] }),
        signal: AbortSignal.timeout(120000) });
      if (!r.ok) throw new Error('ai ' + r.status);
      const text = (await r.json()).choices?.[0]?.message?.content || '';
      await save(text.split('\n'), 'ai');
      fails = 0;
    } catch (e) { fails++; console.warn(e.message); }
    await new Promise(done => setTimeout(done, 3500)); // ไม่เกิน 20 ครั้งต่อนาที
  }
  console.log('จาก AI', added);

  // 2) เติมให้ครบด้วยการสลับคำที่เคยอยู่ตำแหน่งเดียวกันในคลังประโยค
  const groups = new Map(), sentences = corpus.map(r => r[0].split(/\s+/));
  const slot = (s, i) => s.map((w, j) => (j === i ? '_' : w)).join(' ');
  for (const s of sentences) s.forEach((w, i) => {
    const key = slot(s, i);
    if (!groups.has(key)) groups.set(key, new Set());
    groups.get(key).add(w);
  });
  for (let round = 0; added < TARGET && round < 20; round++) {
    const batch = Array.from({ length: TARGET - added + 500 }, () => {
      const s = pick(sentences), out = [...s], i = Math.floor(Math.random() * s.length);
      out[i] = pick([...groups.get(slot(s, i))]);
      const j = Math.floor(Math.random() * s.length);
      if (j !== i) out[j] = pick([...groups.get(slot(s, j))]);
      return out.join(' ');
    });
    await save(batch, 'mix');
  }
  console.log('เพิ่มวันนี้', added, 'รวมเดิม', total);
  if (added < 7000) process.exitCode = 1;
}
main().catch(e => { console.error(e.message); process.exit(1); });
