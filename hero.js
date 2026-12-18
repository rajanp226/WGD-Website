/* Hero: a live network schematic in the style of a transit line diagram.
   Lines run at 0 and 45 degrees, stations sit on them, and small "trains" (data packets)
   travel along each line. As the hero scrolls away the drawing zooms in and fades.
   Drawn on one canvas, paused when off screen, static for reduced motion. */
(function () {
  'use strict';

  var canvas = document.querySelector('.hero__canvas');
  if (!canvas) return;
  var ctx = canvas.getContext('2d');
  var section = document.querySelector('.hero');
  var mqReduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  // design space is 160 x 100; drawn "cover" style so it fills any screen
  var COLORS = ['#5b8cff', '#2fd0de', '#ffb547', '#3ddc97', '#c9d6ff'];
  var LINES = [
    { c: 0, pts: [[-12, 72], [28, 72], [50, 50], [110, 50], [130, 30], [172, 30]] },
    { c: 1, pts: [[22, -12], [22, 22], [50, 50], [80, 80], [122, 80], [146, 104], [146, 112]] },
    { c: 2, pts: [[-12, 32], [40, 32], [60, 12], [96, 12], [110, 26], [110, 112]] },
    { c: 3, pts: [[172, 66], [134, 66], [118, 50], [110, 50], [80, 80], [80, 112]] },
    { c: 4, pts: [[60, 112], [60, 96], [44, 80], [-12, 80]] },
    { c: 1, pts: [[172, 8], [150, 8], [134, 24], [134, 66]] }
  ];

  var W = 0, H = 0, DPR = 1, S = 1, OX = 0, OY = 0;
  var lines = [];   // built per size: [{c, segs:[{ax,ay,bx,by,len,start}], total}]
  var stations = [];
  var trains = [];
  var P = 0;        // scroll progress through the hero, 0..1
  var ptr = { x: 0, y: 0, tx: 0, ty: 0 };
  var visible = true, running = false, lastT = 0;

  function rng(seed) {
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function build() {
    var r = canvas.getBoundingClientRect();
    W = Math.max(1, r.width); H = Math.max(1, r.height);
    DPR = Math.min(window.devicePixelRatio || 1, W < 720 ? 1.75 : 2);
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    // cover: keep the right side of the diagram in view on narrow screens (the text sits on the left)
    S = Math.max(W / 160, H / 100);
    OX = (W - 160 * S) * (W < H ? 0.78 : 0.5);
    OY = (H - 100 * S) / 2;

    lines = LINES.map(function (L) {
      var segs = [], total = 0;
      for (var i = 1; i < L.pts.length; i++) {
        var a = L.pts[i - 1], b = L.pts[i];
        var len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        segs.push({ ax: a[0], ay: a[1], bx: b[0], by: b[1], len: len, start: total });
        total += len;
      }
      return { c: L.c, segs: segs, total: total, pts: L.pts };
    });

    // stations: at every bend and every ~14 units along a line; shared points become interchanges
    var seen = {};
    stations = [];
    lines.forEach(function (L) {
      var step = 14;
      for (var d = 6; d < L.total - 2; d += step) {
        var p = at(L, d);
        if (p[0] < -4 || p[0] > 164 || p[1] < -4 || p[1] > 104) continue;
        var key = Math.round(p[0] / 3) + ',' + Math.round(p[1] / 3);
        if (seen[key]) { seen[key].hub = true; continue; }
        seen[key] = { x: p[0], y: p[1], c: L.c, hub: false };
        stations.push(seen[key]);
      }
      L.pts.forEach(function (q, i) {
        if (i === 0 || i === L.pts.length - 1) return;
        var key = Math.round(q[0] / 3) + ',' + Math.round(q[1] / 3);
        if (seen[key]) { if (seen[key].c !== L.c) seen[key].hub = true; return; }
        seen[key] = { x: q[0], y: q[1], c: L.c, hub: false };
        stations.push(seen[key]);
      });
    });

    var r2 = rng(42);
    trains = [];
    lines.forEach(function (L, i) {
      var n = W < 720 ? 2 : 3;
      for (var k = 0; k < n; k++) {
        trains.push({ line: i, d: r2() * L.total, sp: (6 + r2() * 5) * (k % 2 ? -1 : 1), len: 7 + r2() * 5 });
      }
    });
    draw(0);
  }

  function at(L, d) {
    d = ((d % L.total) + L.total) % L.total;
    for (var i = 0; i < L.segs.length; i++) {
      var s = L.segs[i];
      if (d <= s.start + s.len) {
        var t = (d - s.start) / s.len;
        return [s.ax + (s.bx - s.ax) * t, s.ay + (s.by - s.ay) * t];
      }
    }
    var e = L.segs[L.segs.length - 1];
    return [e.bx, e.by];
  }

  function draw(dt) {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    var reduce = mqReduce.matches;

    // zoom toward the right-centre as the hero scrolls away, plus a little pointer parallax
    ptr.x += (ptr.tx - ptr.x) * 0.06; ptr.y += (ptr.ty - ptr.y) * 0.06;
    var z = 1 + P * P * 1.6;
    var fx = W * 0.62, fy = H * 0.5;
    ctx.globalAlpha = Math.max(0, 1 - P * 1.15);
    ctx.translate(fx + ptr.x * 10, fy + ptr.y * 8);
    ctx.scale(z, z);
    ctx.translate(-fx, -fy);
    function X(u) { return OX + u * S; }
    function Y(v) { return OY + v * S; }

    // fine grid of dots, like a drawing sheet
    var g = 8 * S;
    if (g > 6) {
      ctx.fillStyle = 'rgba(160,190,255,0.09)';
      var x0 = OX % g, y0 = OY % g;
      for (var gx = x0; gx < W; gx += g) for (var gy = y0; gy < H; gy += g) ctx.fillRect(gx - 0.6, gy - 0.6, 1.2, 1.2);
    }

    // lines: a soft glow under a crisp stroke
    var lw = Math.max(2, S * 0.9);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    lines.forEach(function (L) {
      ctx.beginPath();
      L.pts.forEach(function (q, i) { if (i) ctx.lineTo(X(q[0]), Y(q[1])); else ctx.moveTo(X(q[0]), Y(q[1])); });
      ctx.strokeStyle = COLORS[L.c]; ctx.globalAlpha = Math.max(0, 1 - P * 1.15) * 0.14; ctx.lineWidth = lw * 4; ctx.stroke();
      ctx.globalAlpha = Math.max(0, 1 - P * 1.15) * 0.55; ctx.lineWidth = lw; ctx.stroke();
    });
    ctx.globalAlpha = Math.max(0, 1 - P * 1.15);

    // stations
    stations.forEach(function (s) {
      var x = X(s.x), y = Y(s.y);
      ctx.beginPath();
      ctx.arc(x, y, s.hub ? lw * 1.9 : lw * 1.15, 0, Math.PI * 2);
      ctx.fillStyle = '#0b1d45'; ctx.fill();
      ctx.lineWidth = Math.max(1.2, lw * 0.6); ctx.strokeStyle = s.hub ? '#ffffff' : COLORS[s.c]; ctx.stroke();
    });

    // trains: bright heads with fading tails
    trains.forEach(function (t) {
      var L = lines[t.line];
      if (!reduce) t.d += t.sp * dt;
      var steps = 8;
      for (var k = 0; k < steps; k++) {
        var a = at(L, t.d - Math.sign(t.sp) * t.len * k / steps);
        var b = at(L, t.d - Math.sign(t.sp) * t.len * (k + 1) / steps);
        if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) > 6) continue; // wrapped around
        ctx.beginPath(); ctx.moveTo(X(a[0]), Y(a[1])); ctx.lineTo(X(b[0]), Y(b[1]));
        ctx.strokeStyle = 'rgba(255,255,255,' + (0.9 * (1 - k / steps)).toFixed(3) + ')';
        ctx.lineWidth = lw * 1.1; ctx.stroke();
      }
      var h = at(L, t.d);
      ctx.beginPath(); ctx.arc(X(h[0]), Y(h[1]), lw * 1.05, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff'; ctx.fill();
    });
    ctx.globalAlpha = 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  function loop(now) {
    if (!visible || document.hidden || mqReduce.matches) { running = false; lastT = 0; return; }
    var dt = lastT ? Math.min(0.05, (now - lastT) / 1000) : 0;
    lastT = now;
    draw(dt);
    requestAnimationFrame(loop);
  }
  function kick() {
    if (running) return;
    if (mqReduce.matches) { draw(0); return; }
    running = true; lastT = 0;
    requestAnimationFrame(loop);
  }

  window.WGDHero = {
    setProgress: function (p) {
      P = p;
      if (mqReduce.matches) draw(0);
    }
  };

  window.addEventListener('pointermove', function (e) {
    if (e.pointerType !== 'mouse') return;
    ptr.tx = (e.clientX / window.innerWidth - 0.5) * 2;
    ptr.ty = (e.clientY / window.innerHeight - 0.5) * 2;
  }, { passive: true });

  var rt, lastW = 0;
  window.addEventListener('resize', function () {
    clearTimeout(rt);
    rt = setTimeout(function () {
      var r = canvas.getBoundingClientRect();
      if (Math.abs(r.width - lastW) > 2 || Math.abs(r.height - H) > 120) { lastW = r.width; build(); }
    }, 150);
  });
  document.addEventListener('visibilitychange', kick);
  if (mqReduce.addEventListener) mqReduce.addEventListener('change', function () { build(); kick(); });

  if ('IntersectionObserver' in window && section) {
    new IntersectionObserver(function (en) {
      visible = en[0].isIntersecting;
      if (visible) kick();
    }).observe(section);
  }
  lastW = canvas.getBoundingClientRect().width;
  build();
  kick();
})();
