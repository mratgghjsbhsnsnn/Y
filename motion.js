/* อนิเมชันแบบสปริงตามพารามิเตอร์ของ Apple (WWDC23: duration + bounce) */
(function () {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !Element.prototype.animate) return;
  function spring(duration, bounce) {
    const z = 1 - bounce, w = 2 * Math.PI / duration, wd = w * Math.sqrt(1 - z * z);
    const x = t => z >= 1 ? 1 - Math.exp(-w * t) * (1 + w * t)
      : 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + z * w / wd * Math.sin(wd * t));
    const total = duration * (1.1 + bounce * 1.6);
    const points = Array.from({ length: 61 }, (_, i) => i === 60 ? 1 : +x(total * i / 60).toFixed(4));
    const easing = CSS.supports('animation-timing-function', 'linear(0, 1)') ? `linear(${points})` : 'cubic-bezier(.3,1.3,.5,1)';
    return { easing, duration: total * 1000 };
  }
  const smooth = spring(.5, 0), snappy = spring(.4, .15), bouncy = spring(.5, .3);
  document.documentElement.style.setProperty('--spring', spring(.45, .25).easing);
  const $ = id => document.getElementById(id);
  const bar = $('tabbar'), tabs = [...bar.querySelectorAll('button')], pill = document.createElement('span');
  pill.className = 'tab-pill'; bar.prepend(pill);

  // แคปซูลกระจกเลื่อนไปหาแท็บ ยืดตัวระหว่างทาง
  let index = 0, drag = null;
  const rect = i => ({ x: tabs[i].offsetLeft, w: tabs[i].offsetWidth });
  function place(x, w) { pill.style.width = w + 'px'; pill.style.transform = `translateX(${x}px)`; }
  function moveTo(i, animate) {
    const from = getComputedStyle(pill).transform, to = rect(i);
    place(to.x, to.w);
    if (!animate) return;
    pill.animate([{ transform: from }, { transform: `translateX(${to.x}px)` }], bouncy);
    pill.animate([{ scale: '1 1' }, { scale: '1.18 .86', offset: .25 }, { scale: '1 1' }], { duration: 480, easing: 'ease-out' });
  }
  function current() { return Math.max(0, tabs.findIndex(t => t.dataset.tab === location.hash.slice(1))); }
  function enter(node, dir) {
    node.animate([{ opacity: 0, transform: `translateX(${dir * 36}px) scale(.97)` }, { opacity: 1, transform: 'none' }], smooth);
  }
  addEventListener('hashchange', () => {
    const next = current(), dir = next > index ? 1 : -1;
    moveTo(next, true);
    if (next === 2) $('book').animate([{ opacity: 0, transform: 'scale(.86)', borderRadius: '48px' }, { opacity: 1, transform: 'none', borderRadius: '0px' }], snappy);
    else enter($(next ? 'trView' : 'userApp'), dir);
    index = next;
  });
  addEventListener('resize', () => moveTo(current()));
  index = current(); requestAnimationFrame(() => moveTo(index));

  // ลากนิ้วบนแถบแท็บได้แบบ iOS
  bar.addEventListener('pointerdown', e => { drag = { x: e.clientX, moved: false }; });
  bar.addEventListener('pointermove', e => {
    if (!drag || (!drag.moved && Math.abs(e.clientX - drag.x) < 8)) return;
    if (!drag.moved) { drag.moved = true; bar.setPointerCapture(e.pointerId); pill.classList.add('lift'); }
    const r = bar.getBoundingClientRect(), w = rect(0).w;
    place(Math.max(rect(0).x, Math.min(rect(2).x, e.clientX - r.left - w / 2)), w);
  });
  const release = e => {
    if (drag && drag.moved) {
      const r = bar.getBoundingClientRect(), at = e.clientX - r.left;
      const i = tabs.reduce((best, t, n) => Math.abs(rect(n).x + rect(n).w / 2 - at) < Math.abs(rect(best).x + rect(best).w / 2 - at) ? n : best, 0);
      pill.classList.remove('lift');
      if (i === index) moveTo(i, true); else location.hash = tabs[i].dataset.tab;
    }
    drag = null;
  };
  bar.addEventListener('pointerup', release); bar.addEventListener('pointercancel', release);

  // กดแล้วยุบ ปล่อยแล้วเด้งกลับ
  addEventListener('pointerdown', e => {
    const hit = e.target.closest('button, .meta-chip');
    if (!hit || hit.id === 'cover') return;
    const down = hit.animate([{ scale: 1 }, { scale: .9 }], { duration: 140, easing: 'ease-out', fill: 'forwards' });
    const up = () => {
      removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
      down.cancel(); hit.animate([{ scale: .9 }, { scale: 1 }], spring(.45, .45));
    };
    addEventListener('pointerup', up); addEventListener('pointercancel', up);
  }, { passive: true });

  // เมนูและข้อความแจ้ง ผุดขึ้นจากจุดกำเนิด
  new MutationObserver(() => {
    if (!$('settings').hidden) $('settings').animate([{ opacity: 0, scale: .5, translate: '0 60px' }, { opacity: 1, scale: 1, translate: '0 0' }], spring(.45, .22));
  }).observe($('settings'), { attributes: true, attributeFilter: ['hidden'] });
})();
