/* เครื่องแปลซาเรเฟียของเราเอง: ตัดคำ + เทียบคลังประโยค ใช้ได้ทั้งในเบราว์เซอร์และเซิร์ฟเวอร์ */
(function (root) {
  const squash = s => String(s || '').normalize('NFC').toLowerCase().replace(/[\s.!。"“”]+/g, '');
  const seg = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('th', { granularity: 'word' }) : null;

  // corpus: [[ไทยเว้นวรรคทีละคำ, ซาน]] · words: [{word, meaning}] จากพจนานุกรม
  function create(corpus, words) {
    const sent = { TZ: new Map(), ZT: new Map() }, votes = { TZ: new Map(), ZT: new Map() };
    const vote = (d, k, v) => {
      let m = votes[d].get(k); if (!m) votes[d].set(k, m = new Map());
      m.set(v, (m.get(v) || 0) + 1);
    };
    for (const [th, za] of corpus) {
      sent.TZ.set(squash(th), za); sent.ZT.set(squash(za), th);
      const a = th.trim().split(/\s+/), b = za.trim().split(/\s+/);
      if (a.length === b.length) a.forEach((w, i) => { vote('TZ', squash(w), b[i]); vote('ZT', squash(b[i]), w); });
    }
    const lex = {};
    for (const d of ['TZ', 'ZT']) {
      lex[d] = new Map();
      for (const [k, m] of votes[d]) lex[d].set(k, [...m].sort((x, y) => y[1] - x[1])[0][0]);
    }
    // เติมคำจากพจนานุกรม (เฉพาะความหมายสั้น ๆ ที่เป็นคำตรง ๆ) คลังประโยคมีสิทธิ์ก่อน
    function add(list) {
    for (const w of list || []) {
      const senses = String(w.meaning || '').replace(/^\s*(\([^)]*\)\s*)?([ก-ฮ]{1,3}\.\s*)?/, '').split(/[,;\/]/).map(x => x.trim().replace(/\.$/, '')).filter(Boolean);
      for (const s of senses) if (s.length <= 20 && !/\s/.test(s) && !lex.TZ.has(squash(s))) lex.TZ.set(squash(s), w.word);
      if (senses[0] && !lex.ZT.has(squash(w.word))) lex.ZT.set(squash(w.word), senses[0]);
    }
    }
    add(words);

    // ตัดคำไทย: เลือกแบบที่เหลือคำไม่รู้จักน้อยสุด แล้วใช้คำน้อยสุด
    function cutThai(text) {
      const t = squash(text), ends = new Set([0, t.length]);
      if (seg) for (const p of seg.segment(t)) ends.add(p.index);
      const marks = [...ends].sort((a, b) => a - b), best = new Map([[0, { cost: 0, list: [] }]]);
      for (let i = 0; i < marks.length - 1; i++) {
        const from = marks[i], cur = best.get(from);
        for (let j = i + 1; j < marks.length; j++) {
          const to = marks[j];
          if (to - from > 40 && j > i + 1) break;
          const src = t.slice(from, to), out = lex.TZ.get(src);
          if (!out && j > i + 1) continue;
          const cost = cur.cost + (out ? 1 : 100 * src.length);
          if (!best.has(to) || cost < best.get(to).cost) best.set(to, { cost, list: cur.list.concat({ src, out }) });
        }
      }
      return best.get(t.length).list;
    }
    function cutZaan(text) {
      return String(text).trim().split(/\s+/).map(src => ({ src, out: lex.ZT.get(squash(src)) }));
    }

    function translate(text, d) {
      const exact = sent[d].get(squash(text));
      if (exact) return { out: exact, complete: true, source: 'คลังประโยค', parts: [] };
      const parts = d === 'TZ' ? cutThai(text) : cutZaan(text);
      return { out: parts.map(p => p.out || '[' + p.src + ']').join(' '), complete: parts.every(p => p.out), source: 'ตัดคำเทียบคำ', parts };
    }
    // ประโยคตัวอย่างที่มีคำร่วมกันมากสุด (ส่งให้ AI เป็นความรู้)
    function similar(parts, d, n) {
      const keys = new Set(parts.map(p => squash(p.src))), col = d === 'TZ' ? 0 : 1;
      return corpus.map(r => [r[col].split(/\s+/).filter(w => keys.has(squash(w))).length, r]).filter(x => x[0])
        .sort((a, b) => b[0] - a[0]).slice(0, n).map(x => x[1][0] + ' = ' + x[1][1]);
    }
    return { add, translate, similar, thaiWords: [...lex.TZ.keys()] };
  }
  const api = { create, squash };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.Zaan = api;
})(this);
