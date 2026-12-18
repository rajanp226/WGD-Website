/* WGD Consulting Inc.
   Scroll-driven views in plain JS. One requestAnimationFrame loop moves things with
   transform and opacity only, eases out without overshoot, and stops for reduced motion. */
(function () {
  'use strict';

  var doc = document.documentElement;
  var mqReduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var RM = mqReduce.matches;

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }
  function easeInCubic(t) { return t * t * t; }
  function easeInOut(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

  $$('[data-year]').forEach(function (e) { e.textContent = new Date().getFullYear(); });

  var hero = $('.hero');
  function startHero() {
    requestAnimationFrame(function () {
      if (!hero) return;
      hero.classList.add('is-ready');
      // once the entrance has played, the scroll loop drives the words directly
      setTimeout(function () { hero.classList.add('is-live'); dirty = true; kick(); }, 1700);
    });
  }
  // when the opening screen is up, the headline waits for it to lift
  if (document.documentElement.classList.contains('has-loader')) {
    var started = false;
    var go = function () { if (!started) { started = true; startHero(); } };
    document.addEventListener('wgd:reveal', go);
    setTimeout(go, 4000);
  } else requestAnimationFrame(startHero);

  /* ------------------------------------------------------------------ */
  /* Menu (phones and tablets)                                            */
  /* ------------------------------------------------------------------ */
  var menuBtn = $('.menu-btn');
  var menu = $('#menu');
  function setMenu(open) {
    if (!menuBtn || !menu) return;
    menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    menu.hidden = !open;
    document.body.style.overflow = open ? 'hidden' : '';
    if (open) { var first = $('a', menu); first && first.focus(); }
  }
  if (menuBtn && menu) {
    menuBtn.addEventListener('click', function () { setMenu(menu.hidden); });
    menu.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !menu.hidden) { setMenu(false); menuBtn.focus(); }
    });
  }

  /* ------------------------------------------------------------------ */
  /* Intro: words light up with scroll                                    */
  /* ------------------------------------------------------------------ */
  var introEl = $('[data-words]');
  var words = [];
  if (introEl) {
    var hi = { ics: 1, ot: 1, cybersecurity: 1, controlsbased: 1, integration: 1 };
    var full = introEl.textContent.trim();
    var parts = full.split(/\s+/);
    introEl.setAttribute('aria-label', full);
    introEl.textContent = '';
    parts.forEach(function (w, i) {
      var s = document.createElement('span');
      s.className = 'w';
      s.setAttribute('aria-hidden', 'true');
      s.textContent = w;
      var key = w.toLowerCase().replace(/[^a-z]/g, '');
      if (hi[key] && i > 8) s.classList.add('w--hi');
      introEl.appendChild(s);
      if (i < parts.length - 1) introEl.appendChild(document.createTextNode(' '));
      words.push(s);
    });
    introEl.setAttribute('role', 'text');
  }

  /* ------------------------------------------------------------------ */
  /* Reveal on enter                                                      */
  /* ------------------------------------------------------------------ */
  $$('.svc-grid, .defs-grid, .skill-groups, .about-grid, .careers-grid').forEach(function (g) {
    $$('.reveal', g).forEach(function (el, i) { el.style.setProperty('--d', ((i % 3) * 0.1) + 's'); });
  });
  var contactTitle = $('.contact__title');
  var nav = $('.nav');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        en.target.classList.add(en.target === contactTitle ? 'is-ready' : 'in');
        io.unobserve(en.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    $$('.reveal').forEach(function (el) { io.observe(el); });
    if (contactTitle) io.observe(contactTitle);

    // active nav link
    var links = $$('.nav__links a');
    var navIo = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        links.forEach(function (a) { a.classList.toggle('is-active', a.getAttribute('href') === '#' + en.target.id); });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    $$('main section[id]').forEach(function (s) { navIo.observe(s); });
  } else {
    $$('.reveal').forEach(function (el) { el.classList.add('in'); });
    contactTitle && contactTitle.classList.add('is-ready');
  }

  /* ------------------------------------------------------------------ */
  /* Contact: area of interest sets the email subject                      */
  /* ------------------------------------------------------------------ */
  var mail = $('.contact__mail');
  $$('.area__btn').forEach(function (b, _, all) {
    b.addEventListener('click', function () {
      all.forEach(function (o) { var on = o === b; o.classList.toggle('is-on', on); o.setAttribute('aria-pressed', on ? 'true' : 'false'); });
      if (mail) mail.href = 'mailto:info@wgdconsulting.com?subject=' + encodeURIComponent('Project enquiry: ' + b.getAttribute('data-area'));
    });
  });

  /* ------------------------------------------------------------------ */
  /* Elements driven by the scroll loop                                   */
  /* ------------------------------------------------------------------ */
  var progressBar = $('.progress span');
  var heroSticky = $('.hero__sticky');
  var heroWords = $$('.hero__title .hw');
  var heroMeta = $('.hero__meta');
  var heroEyebrow = $('.hero__eyebrow');
  var scrollCue = $('.scroll-cue');
  var impact = $('.impact');
  var impactSticky = $('.impact__sticky');
  var stats = $$('.stat');
  var dotsWrap = $('.impact__dots');
  var timeline = $('.timeline');
  var tlFill = $('.timeline__line span');
  var work = $('.work');
  var track = $('.work__track');
  var cards = $$('.card');
  var workBar = $('.work__bar span');
  var marquees = $$('.marquee');
  var cs = $('.case');
  var csSteps = $$('.cs');
  var segWrap = $('.ring__segs');

  var dots = stats.map(function () {
    var i = document.createElement('i');
    dotsWrap && dotsWrap.appendChild(i);
    return i;
  });

  marquees.forEach(function (m) {
    var inner = $('.marquee__inner', m);
    var span = inner.firstElementChild;
    inner.appendChild(span.cloneNode(true));
    inner.appendChild(span.cloneNode(true));
  });

  // hero words part in different directions as the hero scrolls away
  var heroDirs = [[-0.5, -0.32], [0.42, -0.18], [-0.1, 0.32], [0.38, 0.3]];

  /* ---- case study ring: five segments ---- */
  var RISKS = ['Safety', 'Operations', 'Financial loss', 'Brand', 'Legal'];
  var segs = [];
  if (segWrap) {
    var NS = 'http://www.w3.org/2000/svg';
    var R1 = 101, R2 = 135, gap = 2.5;
    RISKS.forEach(function (name, i) {
      var a0 = (-90 + i * 72 + gap) * Math.PI / 180, a1 = (-90 + (i + 1) * 72 - gap) * Math.PI / 180;
      function pt(r, a) { return (r * Math.cos(a)).toFixed(2) + ' ' + (r * Math.sin(a)).toFixed(2); }
      var d = 'M' + pt(R2, a0) + ' A' + R2 + ' ' + R2 + ' 0 0 1 ' + pt(R2, a1) + ' L' + pt(R1, a1) + ' A' + R1 + ' ' + R1 + ' 0 0 0 ' + pt(R1, a0) + 'Z';
      var g = document.createElementNS(NS, 'g');
      g.setAttribute('class', 'seg');
      var path = document.createElementNS(NS, 'path');
      path.setAttribute('d', d);
      path.style.fill = ['var(--c1)', 'var(--c2)', 'var(--c3)', 'var(--c4)', 'var(--seg5)'][i];
      var am = (a0 + a1) / 2, lr = R2 + 18;
      var tx = document.createElementNS(NS, 'text');
      tx.setAttribute('x', (lr * Math.cos(am)).toFixed(1));
      tx.setAttribute('y', (lr * Math.sin(am) + 4).toFixed(1));
      var c = Math.cos(am);
      tx.setAttribute('text-anchor', Math.abs(c) < 0.2 ? 'middle' : c > 0 ? 'start' : 'end');
      tx.textContent = name;
      g.appendChild(path);
      g.appendChild(tx);
      segWrap.appendChild(g);
      segs.push({ g: g, path: path, text: tx });
    });
  }

  /* ------------------------------------------------------------------ */
  /* Layout cache                                                         */
  /* ------------------------------------------------------------------ */
  var L = { vw: 0, vh: 0, heroTop: 0, heroH: 0, impTop: 0, impH: 0, tlTop: 0, tlH: 0, workTop: 0, workDist: 0, csTop: 0, csH: 0, marq: [], cards: [], docH: 0 };
  var lastW = 0, lastH = 0;
  var mqPhone = window.matchMedia('(max-width: 720px)');
  var PHONE = mqPhone.matches;
  var WORK_STRETCH = 1;

  function pageTop(el) { return el.getBoundingClientRect().top + window.pageYOffset; }

  function layout() {
    PHONE = mqPhone.matches;
    WORK_STRETCH = PHONE ? 1.7 : 1.15;
    L.vw = doc.clientWidth;
    L.vh = (heroSticky && !RM ? heroSticky.offsetHeight : 0) || window.innerHeight;

    if (work && track) {
      if (RM) {
        work.classList.remove('is-pinned');
        work.style.height = '';
        track.style.transform = '';
      } else {
        work.classList.add('is-pinned');
        L.workDist = Math.max(0, track.scrollWidth - L.vw);
        work.style.height = (L.workDist * WORK_STRETCH + L.vh) + 'px';
      }
    }
    if (cs) cs.classList.toggle('is-pinned', !RM);

    L.heroTop = hero ? pageTop(hero) : 0;
    L.heroH = hero ? hero.offsetHeight : 0;
    L.impTop = impact ? pageTop(impact) : 0;
    L.impH = impact ? impact.offsetHeight : 0;
    L.tlTop = timeline ? pageTop(timeline) : 0;
    L.tlH = timeline ? timeline.offsetHeight : 0;
    L.workTop = work ? pageTop(work) : 0;
    L.csTop = cs ? pageTop(cs) : 0;
    L.csH = cs ? cs.offsetHeight : 0;
    L.cards = cards.map(function (c) { return { el: c, left: c.offsetLeft, w: c.offsetWidth }; });
    L.marq = marquees.map(function (m) {
      var inner = $('.marquee__inner', m);
      return { inner: inner, top: pageTop(m), h: m.offsetHeight, w: inner.firstElementChild.offsetWidth, dir: +m.getAttribute('data-dir') || 1 };
    });
    L.docH = doc.scrollHeight;
    lastW = window.innerWidth;
    lastH = window.innerHeight;
    dirty = true;
  }

  /* ------------------------------------------------------------------ */
  /* Main loop                                                            */
  /* ------------------------------------------------------------------ */
  var dirty = true;
  var running = false;
  var ay = -1, ayT = 0; // eased scroll position used on phones

  function kick() { if (!running) { running = true; requestAnimationFrame(frame); } }
  window.addEventListener('scroll', function () { dirty = true; kick(); }, { passive: true });

  function frame(now) {
    var sy = window.pageYOffset;
    var vh = L.vh, vw = L.vw;
    var keepGoing = false;

    // on phones the animations follow an eased copy of the scroll position, so a fast fling stays calm
    var y = sy;
    if (PHONE && !RM) {
      if (ay < 0 || Math.abs(sy - ay) > vh * 3) ay = sy;
      else {
        var kf = 1 - Math.pow(0.86, Math.min(64, now - (ayT || now)) / 16.7);
        ay += (sy - ay) * kf;
        if (Math.abs(sy - ay) < 0.5) ay = sy; else keepGoing = true;
      }
      y = ay;
    } else ay = sy;
    ayT = now;
    var calm = PHONE ? 0.55 : 1;

    var maxScroll = Math.max(1, L.docH - window.innerHeight);
    if (progressBar) progressBar.style.transform = 'scaleX(' + clamp(sy / maxScroll, 0, 1).toFixed(4) + ')';
    if (nav) nav.classList.toggle('on-hero', !!hero && sy < L.heroTop + L.heroH - vh * 0.6);

    if (!RM && (dirty || keepGoing)) {
      /* --- hero: words part and grow, the rest drifts up --- */
      var heroRange = Math.max(1, L.heroH - vh);
      var hp = clamp((y - L.heroTop) / heroRange, 0, 1);
      if (y < L.heroTop + L.heroH && hero && hero.classList.contains('is-live')) {
        var he = easeInOut(hp);
        heroWords.forEach(function (w, i) {
          var d = heroDirs[i % heroDirs.length];
          var tx = d[0] * he * vw * 0.6 * calm;
          var ty = d[1] * he * vh * 0.7 * calm;
          var sc = 1 + he * 0.9 * calm;
          w.style.transform = 'translate3d(' + tx.toFixed(1) + 'px,' + ty.toFixed(1) + 'px,0) scale(' + sc.toFixed(3) + ')';
          w.style.opacity = clamp(1 - (hp - 0.35) * 1.9, 0, 1).toFixed(3);
        });
        if (heroMeta) {
          heroMeta.style.transform = 'translate3d(0,' + (-hp * vh * 0.25).toFixed(1) + 'px,0)';
          heroMeta.style.opacity = clamp(1 - hp * 2.4, 0, 1).toFixed(3);
        }
        if (heroEyebrow) heroEyebrow.style.opacity = clamp(1 - hp * 3, 0, 1).toFixed(3);
        if (scrollCue) scrollCue.style.opacity = clamp(1 - hp * 5, 0, 1).toFixed(3);
      }
      if (window.WGDHero) window.WGDHero.setProgress(hp);

      /* --- intro words --- */
      if (words.length && introEl) {
        var r = introEl.getBoundingClientRect();
        var ip = clamp((vh * 0.85 - r.top) / (r.height + vh * 0.35), 0, 1);
        var on = Math.round(ip * words.length);
        for (var i = 0; i < words.length; i++) {
          var should = i < on;
          if (words[i]._on !== should) { words[i]._on = should; words[i].classList.toggle('on', should); }
        }
      }

      /* --- numbers: zoom in, hold, then move past the camera --- */
      if (impact && y > L.impTop - vh && y < L.impTop + L.impH) {
        var range = Math.max(1, L.impH - vh);
        var P = clamp((y - L.impTop) / range, 0, 1);
        impactSticky.style.setProperty('--p', P.toFixed(4));
        var N = stats.length;
        var active = clamp(Math.floor(P * N + 0.2), 0, N - 1);
        stats.forEach(function (st, i) {
          var local = P * N - i + 0.2;
          if (i === N - 1) local = Math.min(local, 0.7);
          if (i === 0) local = Math.max(local, 0.35);
          var o, s, ty;
          if (local <= 0 || local >= 1) { o = 0; s = 0.6; ty = 0; }
          else if (local < 0.35) {
            var e = easeOutCubic(local / 0.35);
            s = lerp(0.6, 1, e);
            ty = (1 - e) * 60 * calm;
            o = clamp(local / 0.35 * 1.8, 0, 1);
          } else if (local < 0.7) {
            s = 1 + (local - 0.35) * 0.08; ty = 0; o = 1;
          } else {
            var x = (local - 0.7) / 0.3;
            s = 1.03 + easeInCubic(x) * (PHONE ? 0.8 : 1.8);
            ty = -x * 30 * calm;
            o = clamp(1 - x * 1.6, 0, 1);
          }
          st.style.opacity = o.toFixed(3);
          st.style.visibility = o > 0.001 ? 'visible' : 'hidden';
          st.style.transform = 'translate3d(0,' + ty.toFixed(1) + 'px,0) scale(' + s.toFixed(3) + ')';
        });
        dots.forEach(function (d, k) { d.classList.toggle('on', k === active); });
      }

      /* --- markets: vertical scroll drives the horizontal track --- */
      if (work && track && L.workDist > 0 && y > L.workTop - vh && y < L.workTop + L.workDist * WORK_STRETCH + vh) {
        var wp = clamp((y - L.workTop) / (L.workDist * WORK_STRETCH), 0, 1);
        var xOff = -wp * L.workDist;
        track.style.transform = 'translate3d(' + xOff.toFixed(1) + 'px,0,0)';
        if (workBar) workBar.style.transform = 'scaleX(' + wp.toFixed(4) + ')';
        L.cards.forEach(function (c) {
          var center = c.left + c.w / 2 + xOff;
          var ad = Math.min(Math.abs((center - vw / 2) / vw), 1);
          c.el.style.transform = 'translate3d(0,' + (ad * 28 * calm).toFixed(1) + 'px,0) scale(' + (1 - ad * 0.08).toFixed(3) + ')';
          c.el.style.opacity = (1 - ad * 0.35).toFixed(3);
        });
      }

      /* --- case study: the ring fills, one area of risk at a time --- */
      if (cs && y > L.csTop - vh && y < L.csTop + L.csH) {
        var cp = clamp((y - L.csTop) / Math.max(1, L.csH - vh), 0, 1);
        segs.forEach(function (sg, k) {
          var t = clamp((cp - 0.08 - k * 0.11) / 0.12, 0, 1);
          sg.path.style.opacity = (0.12 + 0.88 * t).toFixed(3);
          sg.text.style.opacity = (0.3 + 0.7 * t).toFixed(3);
        });
        csSteps.forEach(function (st, k) {
          var should = cp > 0.06 + k * 0.17;
          if (st._on !== should) { st._on = should; st.classList.toggle('on', should); }
        });
      }

      /* --- events timeline draws as you go --- */
      if (timeline && tlFill) {
        var tp = clamp((y + vh * 0.6 - L.tlTop) / Math.max(1, L.tlH), 0, 1);
        tlFill.style.transform = 'scaleY(' + tp.toFixed(4) + ')';
      }

      /* --- marquees move with the scroll --- */
      L.marq.forEach(function (m) {
        if (y + vh < m.top - 50 || y > m.top + m.h + 50 || !m.w) return;
        var off = ((y * (PHONE ? 0.25 : 0.4)) % m.w + m.w) % m.w;
        var mx = m.dir > 0 ? -off : off - m.w;
        m.inner.style.transform = 'translate3d(' + mx.toFixed(1) + 'px,0,0)';
      });
    }

    dirty = false;
    if (keepGoing) requestAnimationFrame(frame);
    else running = false;
  }

  /* ------------------------------------------------------------------ */
  /* Resize / motion preference                                           */
  /* ------------------------------------------------------------------ */
  function resetInline() {
    $$('.hero__title .hw, .hero__meta, .hero__eyebrow, .scroll-cue, .stat, .work__track, .card, .marquee__inner, .timeline__line span, .seg path, .seg text').forEach(function (el) {
      el.style.transform = ''; el.style.opacity = ''; el.style.visibility = '';
    });
  }
  var resizeT;
  window.addEventListener('resize', function () {
    clearTimeout(resizeT);
    resizeT = setTimeout(function () {
      // ignore the small height changes from the mobile address bar
      if (window.innerWidth !== lastW || Math.abs(window.innerHeight - lastH) > 160) { layout(); kick(); }
    }, 120);
  });
  window.addEventListener('load', function () { layout(); kick(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { layout(); kick(); });
  function onMotionChange() { RM = mqReduce.matches; resetInline(); layout(); kick(); }
  if (mqReduce.addEventListener) mqReduce.addEventListener('change', onMotionChange);
  else if (mqReduce.addListener) mqReduce.addListener(onMotionChange);

  layout();
  kick();

  /* ------------------------------------------------------------------ */
  /* Theme: the new theme spreads from the switch in a clean circle         */
  /* ------------------------------------------------------------------ */
  var toggle = $('.theme-toggle');
  var BG = { light: '#f5f7fb', dark: '#060d1f' };
  function currentTheme() { return doc.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'; }
  function labelToggle() { if (toggle) toggle.setAttribute('aria-label', currentTheme() === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'); }
  function applyTheme(t) {
    doc.setAttribute('data-theme', t);
    try { localStorage.setItem('wgd-theme', t); } catch (e) {}
    labelToggle();
  }
  var switching = false;
  function switchTheme() {
    if (switching) return;
    var next = currentTheme() === 'dark' ? 'light' : 'dark';
    if (RM || !Element.prototype.animate) { applyTheme(next); return; }
    var rect = toggle.getBoundingClientRect();
    var x = rect.left + rect.width / 2, y = rect.top + rect.height / 2;
    var R = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    var frames = [{ clipPath: 'circle(0px at ' + x + 'px ' + y + 'px)' }, { clipPath: 'circle(' + R + 'px at ' + x + 'px ' + y + 'px)' }];
    var opts = { duration: 700, easing: 'cubic-bezier(.22,.8,.24,1)', fill: 'both' };
    switching = true;
    if (document.startViewTransition) {
      var vt = document.startViewTransition(function () { applyTheme(next); });
      vt.ready.then(function () { opts.pseudoElement = '::view-transition-new(root)'; doc.animate(frames, opts); }).catch(function () {});
      vt.finished.then(function () { switching = false; }, function () { switching = false; });
      return;
    }
    var layer = document.createElement('div');
    layer.className = 'wipe-fallback';
    layer.style.background = BG[next];
    document.body.appendChild(layer);
    var anim = layer.animate(frames, opts);
    anim.onfinish = function () {
      applyTheme(next);
      var fade = layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, easing: 'ease-out', fill: 'forwards' });
      fade.onfinish = function () { layer.remove(); switching = false; };
    };
  }
  if (toggle) { labelToggle(); toggle.addEventListener('click', switchTheme); }
  var mqDark = window.matchMedia('(prefers-color-scheme: dark)');
  function onSystemTheme(e) {
    var stored = null;
    try { stored = localStorage.getItem('wgd-theme'); } catch (err) {}
    if (!stored) { doc.setAttribute('data-theme', e.matches ? 'dark' : 'light'); labelToggle(); }
  }
  if (mqDark.addEventListener) mqDark.addEventListener('change', onSystemTheme);

  // Back to top: the header is fixed, so scroll the page itself
  $$('a[href="#top"]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      e.preventDefault();
      window.scrollTo({ top: 0, left: 0, behavior: mqReduce.matches ? 'auto' : 'smooth' });
      if (history.replaceState) history.replaceState(null, '', location.pathname + location.search);
    });
  });
})();
