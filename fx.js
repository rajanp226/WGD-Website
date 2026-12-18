/* WGD Consulting Inc. · the bolder layer
   Opening screen, headline line reveals, stacked practice panels, filling
   outlines, the contact sheet opening out, the footer name, mouse light on
   cards, a cursor ring and a gentler mouse-wheel scroll on desktop.
   Everything here is skipped for reduced motion. */
(function () {
  'use strict';
  var doc = document.documentElement;
  var RM = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var FINE = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  var t0 = performance.now();

  /* ---------- opening screen ---------- */
  if (doc.classList.contains('has-loader')) {
    var lifted = false;
    var lift = function () {
      if (lifted) return; lifted = true;
      var wait = Math.max(0, 1500 - (performance.now() - t0));
      setTimeout(function () {
        doc.classList.add('is-revealing');
        setTimeout(function () { document.dispatchEvent(new Event('wgd:reveal')); }, 280);
        setTimeout(function () {
          doc.classList.remove('has-loader', 'is-revealing');
          window.dispatchEvent(new Event('resize'));
        }, 1150);
        try { sessionStorage.setItem('wgd-seen', '1'); } catch (e) {}
      }, wait);
    };
    if (document.readyState === 'complete') lift();
    else window.addEventListener('load', lift);
    setTimeout(lift, 2600);
  }

  /* ---------- big titles rise word by word ---------- */
  $$('.section-title, .case__title').forEach(function (h) {
    if (h.children.length) return;
    var words = h.textContent.trim().split(/\s+/);
    h.setAttribute('aria-label', h.textContent.trim());
    h.innerHTML = words.map(function (w, i) {
      return '<span class="ln" aria-hidden="true"><span class="ln__i" style="--w:' + i + '">' + w.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</span></span>';
    }).join(' ');
    h.classList.add('split');
  });

  var panels = $$('.panel');
  panels.forEach(function (p) {
    var sh = document.createElement('span');
    sh.className = 'panel__shade';
    p.querySelector('.panel__inner').appendChild(sh);
  });

  if ('IntersectionObserver' in window && !RM) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { threshold: 0.3 });
    $$('.split, .panel').forEach(function (el) { io.observe(el); });
  } else {
    $$('.split, .panel').forEach(function (el) { el.classList.add('in'); });
  }

  /* ---------- outlined letters carry their text for the fill ---------- */
  var abbrs = $$('.def__abbr');
  abbrs.forEach(function (a) { a.setAttribute('data-t', a.textContent.trim()); if (RM) a.style.setProperty('--f', 1); });

  var contact = document.querySelector('.contact.sheet');
  var footMark = document.querySelector('.foot-mark span');

  /* ---------- scroll-linked effects ---------- */
  var vh = window.innerHeight, vw = window.innerWidth;
  window.addEventListener('resize', function () { vh = window.innerHeight; vw = window.innerWidth; dirty = true; tick(); });
  var dirty = true, ticking = false;

  function update() {
    // stacked panels: the one underneath sinks back as the next covers it
    for (var i = 0; i < panels.length - 1; i++) {
      var a = panels[i].getBoundingClientRect();
      var b = panels[i + 1].getBoundingClientRect();
      var q = clamp((a.bottom - b.top) / Math.max(1, a.height), 0, 1);
      panels[i].style.transform = q > 0 ? 'scale(' + (1 - q * 0.06).toFixed(4) + ')' : '';
      var sh = panels[i].querySelector('.panel__shade');
      if (sh) sh.style.opacity = (q * 0.6).toFixed(3);
    }
    abbrs.forEach(function (el) {
      var r = el.getBoundingClientRect();
      el.style.setProperty('--f', clamp((vh * 0.95 - r.top) / (vh * 0.55), 0, 1).toFixed(3));
    });
    if (contact) {
      var cr = contact.getBoundingClientRect();
      var k = clamp((vh - cr.top) / (vh * 0.75), 0, 1);
      var e = 1 - Math.pow(1 - k, 3);
      contact.style.setProperty('--cx', ((1 - e) * (vw < 720 ? 5 : 11)).toFixed(2) + '%');
    }
    if (footMark) {
      var fr = footMark.getBoundingClientRect();
      footMark.style.setProperty('--fy', (clamp((fr.top - vh * 0.55) / (vh * 0.45), 0, 1) * 45).toFixed(2));
    }
  }
  function tick() {
    if (ticking || RM) return;
    ticking = true;
    requestAnimationFrame(function () { ticking = false; if (dirty) { dirty = false; update(); } });
  }
  window.addEventListener('scroll', function () { dirty = true; tick(); }, { passive: true });
  tick();

  if (RM || !FINE) return;

  /* ---------- mouse light on cards ---------- */
  $$('.card, .ev, .skill-group, .path, .def').forEach(function (c) {
    c.classList.add('spot');
    c.addEventListener('pointermove', function (e) {
      var r = c.getBoundingClientRect();
      c.style.setProperty('--mx', (e.clientX - r.left).toFixed(0) + 'px');
      c.style.setProperty('--my', (e.clientY - r.top).toFixed(0) + 'px');
    });
  });

  /* ---------- cursor ring ---------- */
  var ring = document.querySelector('.cursor');
  var mx = -100, my = -100, cx = -100, cy = -100, ringLoop = false;
  function ringFrame() {
    cx += (mx - cx) * 0.22; cy += (my - cy) * 0.22;
    ring.style.transform = 'translate3d(' + cx.toFixed(1) + 'px,' + cy.toFixed(1) + 'px,0)';
    if (Math.abs(mx - cx) + Math.abs(my - cy) > 0.3) requestAnimationFrame(ringFrame); else ringLoop = false;
  }
  if (ring) {
    doc.classList.add('fx-cursor');
    document.addEventListener('pointermove', function (e) {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      mx = e.clientX; my = e.clientY;
      if (cx < -50) { cx = mx; cy = my; }
      ring.classList.add('is-on');
      ring.classList.toggle('is-link', !!(e.target.closest && e.target.closest('a, button, [role="button"], label')));
      if (!ringLoop) { ringLoop = true; requestAnimationFrame(ringFrame); }
    }, { passive: true });
    document.addEventListener('pointerdown', function () { ring.classList.add('is-down'); });
    document.addEventListener('pointerup', function () { ring.classList.remove('is-down'); });
    document.documentElement.addEventListener('mouseleave', function () { ring.classList.remove('is-on'); });
  }

  /* ---------- gentler mouse-wheel scroll ---------- */
  var target = 0, cur = 0, active = false, last = 0;
  function maxY() { return Math.max(0, document.documentElement.scrollHeight - window.innerHeight); }
  function scrollFrame(now) {
    if (!active) return;
    var dt = Math.min(48, now - (last || now)); last = now;
    cur += (target - cur) * (1 - Math.pow(0.88, dt / 16.7));
    if (Math.abs(target - cur) < 0.6) { cur = target; active = false; }
    window.scrollTo({ top: cur, left: 0, behavior: 'instant' });
    if (active) requestAnimationFrame(scrollFrame);
  }
  function canScrollInside(el) {
    for (; el && el !== document.body && el !== doc; el = el.parentElement) {
      var s = getComputedStyle(el);
      if (/(auto|scroll)/.test(s.overflowY) && el.scrollHeight > el.clientHeight + 1) return true;
    }
    return false;
  }
  window.addEventListener('wheel', function (e) {
    if (e.ctrlKey || e.defaultPrevented || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    if (doc.classList.contains('has-loader') || canScrollInside(e.target)) return;
    var d = e.deltaY * (e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? window.innerHeight : 1);
    e.preventDefault();
    if (!active) { cur = window.pageYOffset; target = cur; last = 0; }
    target = clamp(target + d, 0, maxY());
    if (!active) { active = true; requestAnimationFrame(scrollFrame); }
  }, { passive: false });
  function stop() { active = false; }
  window.addEventListener('keydown', stop);
  window.addEventListener('pointerdown', stop);
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('a[href^="#"]')) stop(); });
})();
