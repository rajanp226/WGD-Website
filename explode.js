/* Exploded view: an isometric teardown of an integrated transit control system.
   Each layer is drawn once, in fine detail, to its own offscreen canvas; scrolling
   only moves those bitmaps along one clean vertical axis, so it stays smooth on phones. */
(function () {
  'use strict';

  var section = document.querySelector('.explode');
  if (!section) return;
  var canvas = section.querySelector('.explode__canvas');
  var head = section.querySelector('.explode__head');
  var headBottom = 0; // px from the canvas top to the bottom of the heading
  var ctx = canvas.getContext('2d');
  var doc = document.documentElement;
  var mqReduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  var LAYERS = [ // bottom to top
    { key: 'field', short: 'Field', name: 'Field and infrastructure', tech: 'Operational technology', head: 18 },
    { key: 'security', short: 'Security', name: 'Physical security', tech: 'CCTV · access control', head: 14 },
    { key: 'comms', short: 'Comms', name: 'Communications', tech: 'Radio · DAS · wireless', head: 44 },
    { key: 'networks', short: 'Networks', name: 'Networks', tech: 'Physical · logical design', head: 8 },
    { key: 'scada', short: 'SCADA', name: 'SCADA and controls', tech: 'Industrial control systems', head: 18 },
    { key: 'cyber', short: 'Cyber', name: 'Cybersecurity', tech: 'Design · strategy · risk', head: 14 },
    { key: 'enterprise', short: 'Enterprise', name: 'Enterprise architecture', tech: 'How every system fits together', head: 8 }
  ];

  var DPR = 1, W = 0, H = 0, S = 0, T = 0, mobile = false, parts = 0;
  var pal = null, fontFamily = 'system-ui, sans-serif';
  var particles = [];
  var running = false, lastT = 0;

  /* ---------------- helpers ---------------- */
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rng(seed) { // mulberry32: same drawing every time
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function parse(c) {
    c = (c || '').trim();
    if (c[0] === '#') {
      if (c.length === 4) c = '#' + c[1] + c[1] + c[2] + c[2] + c[3] + c[3];
      return [parseInt(c.substr(1, 2), 16), parseInt(c.substr(3, 2), 16), parseInt(c.substr(5, 2), 16)];
    }
    var m = c.match(/[\d.]+/g);
    return m ? [+m[0], +m[1], +m[2]] : [128, 128, 128];
  }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function rgba(c, a) { return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + (a == null ? 1 : a) + ')'; }
  function easeOut(t) { return 1 - Math.pow(1 - t, 3); } // settles without overshoot
  function smooth(t) { return t * t * (3 - 2 * t); }

  function readPalette() {
    var cs = getComputedStyle(doc);
    var dark = doc.getAttribute('data-theme') === 'dark';
    var surf = parse(cs.getPropertyValue('--surface'));
    var surf2 = parse(cs.getPropertyValue('--surface-2'));
    var text = parse(cs.getPropertyValue('--text'));
    var black = [0, 0, 0];
    fontFamily = cs.getPropertyValue('--font') || fontFamily;
    pal = {
      dark: dark,
      text: text,
      top: dark ? mix(surf2, text, 0.05) : mix(surf, surf2, 0.4),
      left: mix(surf, black, dark ? 0.35 : 0.1),
      right: mix(surf, black, dark ? 0.5 : 0.2),
      paper: dark ? mix(surf2, text, 0.1) : [255, 255, 255],
      acc: parse(cs.getPropertyValue('--c1')),
      acc2: parse(cs.getPropertyValue('--c2')),
      acc3: parse(cs.getPropertyValue('--c4')),
      c3: parse(cs.getPropertyValue('--c3'))
    };
  }

  /* ---------------- isometric drawing on a layer bitmap ---------------- */
  function Layer(def) {
    this.def = def;
    this.pad = 8;
    this.head = Math.round(def.head * (S / 520));
    this.w = S + this.pad * 2;
    this.h = this.pad * 2 + this.head + S / 2 + T;
    this.ox = this.pad + S / 2;
    this.oy = this.pad + this.head;
    this.c = document.createElement('canvas');
    this.c.width = Math.ceil(this.w * DPR);
    this.c.height = Math.ceil(this.h * DPR);
    this.g = this.c.getContext('2d');
    this.g.scale(DPR, DPR);
  }
  Layer.prototype.p = function (u, v, z) {
    return [this.ox + (u - v) * S / 2, this.oy + (u + v) * S / 4 - (z || 0)];
  };
  Layer.prototype.poly = function (pts, fill, stroke, lw) {
    var g = this.g;
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
    g.closePath();
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw || 0.6; g.stroke(); }
  };
  Layer.prototype.line = function (a, b, stroke, lw) {
    var g = this.g;
    g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]);
    g.strokeStyle = stroke; g.lineWidth = lw || 0.6; g.stroke();
    parts++;
  };
  Layer.prototype.box = function (u, v, du, dv, h, top, stroke, z0) {
    var p = this.p.bind(this), z = z0 || 0;
    this.poly([p(u, v + dv, z), p(u + du, v + dv, z), p(u + du, v + dv, z + h), p(u, v + dv, z + h)], rgba(pal.left), stroke);
    this.poly([p(u + du, v + dv, z), p(u + du, v, z), p(u + du, v, z + h), p(u + du, v + dv, z + h)], rgba(pal.right), stroke);
    this.poly([p(u, v, z + h), p(u + du, v, z + h), p(u + du, v + dv, z + h), p(u, v + dv, z + h)], top || rgba(pal.top), stroke);
    parts++;
  };
  Layer.prototype.dot = function (u, v, z, r, fill) {
    var q = this.p(u, v, z);
    this.g.fillStyle = fill;
    this.g.fillRect(q[0] - r / 2, q[1] - r / 2, r, r);
    parts++;
  };
  Layer.prototype.slab = function () {
    var p = this.p.bind(this);
    var edge = rgba(pal.text, 0.32), fine = rgba(pal.text, 0.12);
    this.poly([p(0, 1, 0), p(1, 1, 0), p(1, 1, -T), p(0, 1, -T)], rgba(pal.left), edge);
    this.poly([p(1, 1, 0), p(1, 0, 0), p(1, 0, -T), p(1, 1, -T)], rgba(pal.right), edge);
    this.poly([p(0, 0, 0), p(1, 0, 0), p(1, 1, 0), p(0, 1, 0)], rgba(pal.top), edge, 0.8);
    // inset border and registration ticks
    var k = 0.025;
    this.poly([p(k, k, 0), p(1 - k, k, 0), p(1 - k, 1 - k, 0), p(k, 1 - k, 0)], null, fine, 0.6);
    var corners = [[k, k], [1 - k, k], [1 - k, 1 - k], [k, 1 - k]];
    var self = this;
    corners.forEach(function (c) {
      self.line(p(c[0] - 0.012, c[1], 0), p(c[0] + 0.012, c[1], 0), rgba(pal.acc, 0.8), 0.8);
      self.line(p(c[0], c[1] - 0.012, 0), p(c[0], c[1] + 0.012, 0), rgba(pal.acc, 0.8), 0.8);
    });
    parts += 3;
  };

  /* ---------------- layer artwork ---------------- */
  var ART = {
    field: function (L, r) {
      var k = S / 520, fine = rgba(pal.text, 0.06);
      for (var i = 0; i <= 20; i++) {
        L.line(L.p(0.04 + i * 0.046, 0.04, 0), L.p(0.04 + i * 0.046, 0.96, 0), fine, 0.5);
        L.line(L.p(0.04, 0.04 + i * 0.046, 0), L.p(0.96, 0.04 + i * 0.046, 0), fine, 0.5);
      }
      // two tracks with sleepers
      var rail = rgba(pal.text, 0.55), sl = rgba(pal.text, 0.22);
      [0.36, 0.56].forEach(function (v) {
        for (var u = 0.05; u < 0.95; u += mobile ? 0.03 : 0.02) L.line(L.p(u, v - 0.035, 0), L.p(u, v + 0.035, 0), sl, 0.8);
        L.line(L.p(0.04, v - 0.022, 0), L.p(0.96, v - 0.022, 0), rail, 1);
        L.line(L.p(0.04, v + 0.022, 0), L.p(0.96, v + 0.022, 0), rail, 1);
        for (var s = 0.1; s < 0.92; s += 0.16) L.dot(s, v, 0.5 * k, 2.4, rgba(pal.acc2, 0.95)); // track sensors
      });
      // platform
      L.box(0.16, 0.7, 0.68, 0.12, 6 * k, null, rgba(pal.text, 0.25));
      for (var e = 0.2; e < 0.82; e += 0.05) L.dot(e, 0.71, 6 * k, 1.6, rgba(pal.acc3, 0.9));
      // wayside signal cabinets and signals
      var u0 = 0.08;
      while (u0 < 0.9) {
        var h = (8 + r() * 6) * k;
        L.box(u0, 0.12, 0.05, 0.07, h, null, rgba(pal.text, 0.28));
        L.dot(u0 + 0.025, 0.14, h, 2.2, r() < 0.7 ? rgba(pal.acc3, 0.95) : rgba(pal.acc, 0.95));
        u0 += 0.1 + r() * 0.06;
      }
      for (var q = 0.15; q < 0.9; q += 0.25) {
        L.box(q, 0.86, 0.012, 0.012, 16 * k, null, rgba(pal.text, 0.35));
        L.dot(q + 0.006, 0.866, 16 * k, 3, rgba(q < 0.5 ? pal.acc3 : pal.acc, 0.95));
      }
    },
    security: function (L, r) {
      var k = S / 520, h = 9 * k, edge = rgba(pal.text, 0.28);
      // camera fields of view, drawn first so walls sit on top
      var cams = [[0.08, 0.08, 0.22, 0.16, 0.12, 0.26], [0.92, 0.08, 0.72, 0.2, 0.84, 0.28], [0.08, 0.92, 0.18, 0.7, 0.3, 0.8],
        [0.92, 0.92, 0.74, 0.76, 0.82, 0.68], [0.45, 0.55, 0.6, 0.7, 0.66, 0.6], [0.45, 0.08, 0.38, 0.28, 0.55, 0.26]];
      cams.forEach(function (c) {
        L.poly([L.p(c[0], c[1], h), L.p(c[2], c[3], 0), L.p(c[4], c[5], 0)], rgba(pal.acc2, 0.1), rgba(pal.acc2, 0.35), 0.6);
        parts++;
      });
      // floor plan walls with door gaps
      var walls = [[0.05, 0.05, 0.9, 0.014], [0.05, 0.05, 0.014, 0.9], [0.05, 0.936, 0.9, 0.014], [0.936, 0.05, 0.014, 0.9],
        [0.4, 0.05, 0.014, 0.36], [0.4, 0.55, 0.014, 0.4], [0.05, 0.5, 0.26, 0.014], [0.45, 0.5, 0.5, 0.014]];
      walls.sort(function (a, b) { return (a[0] + a[1]) - (b[0] + b[1]); });
      walls.forEach(function (w) { L.box(w[0], w[1], w[2], w[3], h, null, edge); });
      cams.forEach(function (c) { L.dot(c[0], c[1], h, 3, rgba(pal.text, 0.8)); });
      // card readers at the doors
      [[0.407, 0.43], [0.407, 0.53], [0.33, 0.507], [0.43, 0.507]].forEach(function (d) { L.dot(d[0], d[1], h * 0.6, 2.6, rgba(pal.acc3, 0.95)); });
      // desks
      for (var i = 0; i < (mobile ? 6 : 10); i++) {
        var u = 0.5 + r() * 0.36, v = 0.12 + r() * 0.3;
        L.box(u, v, 0.05, 0.03, 3 * k, null, rgba(pal.text, 0.18));
      }
    },
    comms: function (L, r) {
      var k = S / 520;
      var towers = [[0.22, 0.26], [0.72, 0.22], [0.3, 0.74], [0.78, 0.7]];
      // coverage rings
      towers.forEach(function (t, ti) {
        [0.07, 0.13, 0.19].forEach(function (rad, ri) {
          var g = L.g, n = 48;
          g.beginPath();
          for (var j = 0; j <= n; j++) {
            var a = j / n * Math.PI * 2, q = L.p(t[0] + Math.cos(a) * rad, t[1] + Math.sin(a) * rad, 0);
            if (j) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]);
          }
          g.strokeStyle = rgba(ti % 2 ? pal.acc2 : pal.acc, 0.45 - ri * 0.12);
          g.lineWidth = 0.8; g.stroke(); parts++;
        });
      });
      // distributed antenna system: a cable run with nodes
      var path = [[0.06, 0.5], [0.5, 0.5], [0.5, 0.92], [0.5, 0.5], [0.94, 0.5]], cab = rgba(pal.text, 0.45);
      for (var i = 1; i < path.length; i++) L.line(L.p(path[i - 1][0], path[i - 1][1], 0), L.p(path[i][0], path[i][1], 0), cab, 1);
      for (var u = 0.1; u < 0.92; u += 0.08) L.dot(u, 0.5, 0, 3, rgba(pal.acc3, 0.95));
      for (var v = 0.58; v < 0.92; v += 0.08) L.dot(0.5, v, 0, 3, rgba(pal.acc3, 0.95));
      L.box(0.47, 0.47, 0.06, 0.06, 7 * k, null, rgba(pal.text, 0.3)); // head-end
      // masts, back to front
      towers.slice().sort(function (a, b) { return (a[0] + a[1]) - (b[0] + b[1]); }).forEach(function (t) {
        var h = (30 + r() * 10) * k;
        L.box(t[0] - 0.01, t[1] - 0.01, 0.02, 0.02, h, null, rgba(pal.text, 0.35));
        L.box(t[0] - 0.025, t[1] - 0.006, 0.05, 0.012, 3 * k, null, rgba(pal.text, 0.35), h * 0.78);
        L.dot(t[0], t[1], h + 1, 3.2, rgba(pal.acc, 0.95));
      });
    },
    networks: function (L) {
      var lanes = 6, edge = rgba(pal.text, 0.22), tick = rgba(pal.text, 0.14), k = S / 520;
      for (var j = 0; j < lanes; j++) {
        var v = 0.12 + j * 0.14;
        L.poly([L.p(0.07, v, 0), L.p(0.93, v, 0), L.p(0.93, v + 0.06, 0), L.p(0.07, v + 0.06, 0)], rgba(mix(pal.top, pal.text, 0.04)), edge, 0.6);
        for (var u = 0.08; u < 0.93; u += mobile ? 0.03 : 0.015) L.line(L.p(u, v, 0), L.p(u, v + 0.012, 0), tick, 0.5);
      }
      // core switches at both ends, linked as a ring
      var ring = rgba(pal.acc, 0.5);
      L.line(L.p(0.035, 0.15, 0), L.p(0.035, 0.85, 0), ring, 1);
      L.line(L.p(0.965, 0.15, 0), L.p(0.965, 0.85, 0), ring, 1);
      for (j = 0; j < lanes; j++) {
        var vv = 0.12 + j * 0.14;
        L.box(0.02, vv + 0.005, 0.035, 0.05, 4 * k, null, edge);
        L.box(0.945, vv + 0.005, 0.035, 0.05, 4 * k, null, edge);
        L.dot(0.037, vv + 0.03, 4 * k, 2, rgba(pal.acc3, 0.95));
        L.dot(0.962, vv + 0.03, 4 * k, 2, rgba(pal.acc3, 0.95));
      }
    },
    scada: function (L, r) {
      var cols = 4, rows = 3, du = 0.16, dv = 0.2;
      var gu = (0.9 - cols * du) / (cols - 1), gv = (0.88 - rows * dv) / (rows - 1);
      var blocks = [];
      for (var j = 0; j < rows; j++) for (var i = 0; i < cols; i++) blocks.push([0.05 + i * (du + gu), 0.06 + j * (dv + gv)]);
      var tr = rgba(pal.acc, 0.5), via = rgba(pal.acc, 0.9);
      var nTr = mobile ? 36 : 80;
      for (var t = 0; t < nTr; t++) {
        var a = blocks[Math.floor(r() * blocks.length)], b = blocks[Math.floor(r() * blocks.length)];
        if (a === b) continue;
        var off = (r() - 0.5) * 0.12;
        var ax = a[0] + du / 2 + off * 0.5, ay = a[1] + dv / 2 + off, bx = b[0] + du / 2 - off * 0.5, by = b[1] + dv / 2 - off;
        var mx = ax + (bx - ax) * (0.3 + r() * 0.4);
        L.line(L.p(ax, ay, 0), L.p(mx, ay, 0), tr, 0.7);
        L.line(L.p(mx, ay, 0), L.p(mx, by, 0), tr, 0.7);
        L.line(L.p(mx, by, 0), L.p(bx, by, 0), tr, 0.7);
        L.dot(mx, ay, 0, 2, via); L.dot(mx, by, 0, 2, via);
      }
      // control cabinets with I/O modules and status lights
      var h = 14 * (S / 520), edge = rgba(pal.text, 0.3);
      blocks.forEach(function (bl) {
        L.box(bl[0], bl[1], du, dv, h, null, edge);
        for (var m = 0; m < 6; m++) {
          var uu = bl[0] + du * (0.1 + m * 0.14);
          L.line(L.p(uu, bl[1] + dv * 0.18, h), L.p(uu, bl[1] + dv * 0.82, h), rgba(pal.text, 0.22), 0.6);
          L.dot(uu + du * 0.05, bl[1] + dv * 0.25, h, 1.8, r() < 0.8 ? rgba(pal.acc3, 0.95) : rgba(pal.c3 || pal.acc, 0.95));
        }
        for (var q = 0; q < 5; q++) L.dot(bl[0] + du * (0.15 + q * 0.17), bl[1] + dv, h * 0.5, 1.6, rgba(pal.text, 0.4));
      });
    },
    cyber: function (L, r) {
      var n = 3, gap = 0.05, sz = (0.92 - gap * (n - 1)) / n, k = S / 520;
      var pods = mobile ? 6 : 8, hh = 3 * k;
      for (var v = 0; v < n; v++) {
        for (var u = 0; u < n; u++) {
          var uu = 0.04 + u * (sz + gap), vv = 0.04 + v * (sz + gap);
          L.box(uu, vv, sz, sz, hh, null, rgba(pal.text, 0.25));
          var pc = sz / (pods + 1);
          for (var j = 1; j <= pods; j++) for (var i = 1; i <= pods; i++) {
            var x = r();
            L.dot(uu + i * pc, vv + j * pc, hh, mobile ? 1.6 : 1.8, x < 0.22 ? rgba(pal.acc3, 0.95) : x < 0.25 ? rgba(pal.acc, 0.95) : rgba(pal.text, x < 0.85 ? 0.3 : 0.1));
          }
        }
      }
      // firewall walls between the zones
      var wt = rgba(mix(pal.top, pal.acc, 0.5)), edge = rgba(pal.text, 0.3), wh = 10 * k;
      for (var w = 1; w < n; w++) {
        var g0 = 0.04 + w * (sz + gap) - gap * 0.7;
        L.box(0.03, g0, 0.94, gap * 0.4, wh, wt, edge);
      }
      for (w = 1; w < n; w++) {
        var g1 = 0.04 + w * (sz + gap) - gap * 0.7;
        L.box(g1, 0.03, gap * 0.4, 0.94, wh, wt, edge);
      }
    },
    enterprise: function (L, r) {
      var k = S / 520, h = 4 * k, edge = rgba(pal.text, 0.28);
      var tiers = [[[0.22, 0.08, 0.56, 0.14]],
        [[0.08, 0.36, 0.24, 0.16], [0.38, 0.36, 0.24, 0.16], [0.68, 0.36, 0.24, 0.16]],
        [[0.06, 0.68, 0.17, 0.2], [0.29, 0.68, 0.17, 0.2], [0.53, 0.68, 0.17, 0.2], [0.77, 0.68, 0.17, 0.2]]];
      // connectors first
      var con = rgba(pal.acc, 0.6);
      for (var t = 1; t < tiers.length; t++) {
        tiers[t].forEach(function (b, i) {
          var parent = tiers[t - 1][Math.min(tiers[t - 1].length - 1, Math.floor(i * tiers[t - 1].length / tiers[t].length))];
          var bx = b[0] + b[2] / 2, pv = parent[1] + parent[3], my = (pv + b[1]) / 2, px = parent[0] + parent[2] / 2;
          L.line(L.p(px, pv, 0), L.p(px, my, 0), con, 0.9);
          L.line(L.p(px, my, 0), L.p(bx, my, 0), con, 0.9);
          L.line(L.p(bx, my, 0), L.p(bx, b[1], 0), con, 0.9);
          L.dot(bx, my, 0, 2.2, rgba(pal.acc, 0.95));
        });
      }
      tiers.forEach(function (row, ti) {
        row.forEach(function (b) {
          L.box(b[0], b[1], b[2], b[3], h, rgba(pal.paper), edge);
          L.poly([L.p(b[0] + 0.02, b[1] + 0.025, h), L.p(b[0] + b[2] * 0.55, b[1] + 0.025, h), L.p(b[0] + b[2] * 0.55, b[1] + 0.045, h), L.p(b[0] + 0.02, b[1] + 0.045, h)], rgba(ti ? pal.acc2 : pal.acc, 0.8));
          for (var l = 0; l < 3; l++) {
            var vv = b[1] + 0.07 + l * 0.025;
            if (vv > b[1] + b[3] - 0.015) break;
            L.line(L.p(b[0] + 0.02, vv, h), L.p(b[0] + 0.02 + b[2] * (0.4 + r() * 0.4), vv, h), rgba(pal.text, 0.3), 0.6);
          }
        });
      });
    }
  };

  /* ---------------- build ---------------- */
  var layers = [];
  function build() {
    var rect = canvas.getBoundingClientRect();
    W = Math.max(1, Math.round(rect.width));
    H = Math.max(1, Math.round(rect.height));
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    mobile = W < 700;
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);

    // offsets ignore the heading's own scroll transform; the canvas sits at the panel's top
    headBottom = head && !mqReduce.matches ? head.offsetTop + head.offsetHeight : 0;

    // slab size: leave room on the right for callouts, and make sure the exploded stack
    // fits the full panel height with gaps of at least ~36% of a slab's depth
    S = W < 440 ? W * 0.52 : mobile ? W * 0.58 : Math.min(W * 0.42, 620);
    T = Math.max(5, S * 0.024);
    var fitS = 2 * (H - 128 - 6 * T) / (1 + 6 * 0.36);
    S = Math.max(140, Math.min(S, fitS));
    T = Math.max(5, S * 0.024);

    readPalette();
    parts = 0;
    layers = LAYERS.map(function (def, i) {
      var L = new Layer(def);
      L.slab();
      ART[def.key](L, rng(1000 + i * 77));
      return L;
    });

    // live traffic on the network
    var r = rng(7);
    particles = [];
    var per = mobile ? 14 : 30;
    for (var k = 0; k < 6; k++) {
      for (var n = 0; n < per; n++) {
        particles.push({ lane: k, u: r(), sp: (0.05 + r() * 0.08) * (k % 2 ? -1 : 1), len: 0.012 + r() * 0.02, c: r() });
      }
    }
    parts += particles.length;
    draw(true);
  }

  /* ---------------- scroll state ---------------- */
  // On phones a fling moves the page very fast, so ease the animation toward the scroll position
  var mqPhone = window.matchMedia('(max-width: 720px)');
  var SP = -1, spT = 0;
  function smoothP(raw) {
    var now = performance.now();
    if (!mqPhone.matches || SP < 0 || now - spT > 250) { SP = raw; spT = now; return raw; }
    var k = 1 - Math.pow(0.88, (now - spT) / 16.7); // about 12% of the gap per frame
    spT = now;
    SP += (raw - SP) * k;
    if (Math.abs(raw - SP) < 0.0004) SP = raw;
    return SP;
  }
  function settling(raw) { return SP >= 0 && Math.abs(raw - SP) > 0.0004; }
  function progress() {
    var r = section.getBoundingClientRect();
    var range = Math.max(1, section.offsetHeight - (window.innerHeight || H));
    return { p: clamp(-r.top / range, 0, 1), visible: r.top < window.innerHeight && r.bottom > 0 };
  }

  // e[k]: how far layer k has lifted from the one below (0 = assembled, 1 = fully exploded)
  function explodeAmounts(P) {
    var e = [0];
    for (var k = 1; k < LAYERS.length; k++) {
      var val;
      if (P < 0.7) {
        var a = clamp((P - 0.08) / 0.42, 0, 1);
        var d = (LAYERS.length - 1 - k) / (LAYERS.length - 1) * 0.35; // top layers lift first
        var t = clamp((a - d) / 0.65, 0, 1);
        val = t <= 0 ? 0 : easeOut(t);
      } else {
        var b = clamp((P - 0.7) / 0.22, 0, 1);
        var d2 = (k - 1) / (LAYERS.length - 1) * 0.3; // bottom closes first
        var c = clamp((b - d2) / 0.7, 0, 1);
        val = 1 - easeOut(c);
      }
      e.push(clamp(val, 0, 1));
    }
    return e;
  }

  function draw(force, dt) {
    if (!layers.length) return;
    var reduce = mqReduce.matches;
    var st = progress();
    var P = reduce ? 0 : smoothP(st.p);
    var e = explodeAmounts(P);

    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);

    var gapMax = Math.max(18, Math.min((H - 128 - S / 2 - 6 * T) / 6, S * 0.34));
    var lift = [0], total = 0;
    for (var k = 1; k < LAYERS.length; k++) { total += T + gapMax * e[k]; lift.push(total); }
    var stackH = total + S / 2 + T;
    var eAvg = 0; for (k = 1; k < e.length; k++) eAvg += clamp(e[k], 0, 1); eAvg /= (e.length - 1);

    // the heading steps aside while the parts are apart, so the drawing gets the whole panel
    var away = reduce ? 0 : clamp(eAvg * 2.2, 0, 1);
    if (head && !reduce) {
      head.style.opacity = (1 - away).toFixed(3);
      head.style.transform = 'translate3d(0,' + (-away * 40).toFixed(1) + 'px,0) scale(' + (1 - away * 0.06).toFixed(3) + ')';
    } else if (head) { head.style.opacity = ''; head.style.transform = ''; }
    var top0 = headBottom + 12, top1 = 90, bot = H - 34; // top1 clears the floating nav
    var areaTop = top0 + (top1 - top0) * away;
    var midY = (areaTop + bot) / 2;
    var cx = W < 440 ? W * 0.34 : mobile ? W * 0.38 : W * 0.41;
    var bottomY = midY + stackH / 2 - S / 2 - T; // y of the bottom slab's top corner

    // alignment axes through the four corners (only visible when apart)
    if (eAvg > 0.02) {
      ctx.save();
      ctx.setLineDash([3, 4]);
      ctx.strokeStyle = rgba(pal.text, 0.22 * eAvg);
      ctx.lineWidth = 0.8;
      var yTop = bottomY - lift[LAYERS.length - 1];
      [[-S / 2, S / 4], [0, 0], [S / 2, S / 4], [0, S / 2]].forEach(function (c) {
        ctx.beginPath();
        ctx.moveTo(cx + c[0], yTop + c[1] - 10);
        ctx.lineTo(cx + c[0], bottomY + c[1] + T + 10);
        ctx.stroke();
      });
      ctx.restore();
    }

    // slabs, bottom to top
    for (k = 0; k < layers.length; k++) {
      var L = layers[k];
      var y = bottomY - lift[k];
      ctx.drawImage(L.c, cx - L.ox, y - L.oy, L.w, L.h);
      if (L.def.key === 'networks') drawParticles(cx, y, dt || 0, reduce);
    }

    // callouts with leader lines
    var labelX = cx + S / 2 + (mobile ? 14 : 48);
    var fsName = mobile ? 10.5 : 12.5, fsTech = mobile ? 9.5 : 11.5;
    var minGap = fsName + fsTech + 12;
    // label rows never overlap: walk bottom-up and keep each row at least minGap above the last
    var rows = [], prev = Infinity;
    for (k = 0; k < layers.length; k++) {
      var ayk = bottomY - lift[k] + (0.82 + 0.3) * S / 4;
      var ly = Math.min(ayk, prev - minGap);
      rows.push(ly); prev = ly;
    }
    for (k = 0; k < layers.length; k++) {
      var a = clamp((k === 0 ? eAvg : e[k]) * 2.4 - 1.3, 0, 1);
      if (a <= 0 || reduce) continue;
      var yk = bottomY - lift[k];
      var ax = cx + (0.82 - 0.3) * S / 2, ay0 = yk + (0.82 + 0.3) * S / 4, ay = rows[k];
      ctx.globalAlpha = a;
      ctx.strokeStyle = rgba(pal.text, 0.55);
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(ax, ay0);
      var elbow = labelX - (mobile ? 10 : 22);
      ctx.lineTo(elbow, ay0);
      ctx.lineTo(elbow + (ay === ay0 ? 0 : 8), ay);
      ctx.lineTo(labelX - 6, ay);
      ctx.stroke();
      ctx.fillStyle = rgba(pal.acc2);
      ctx.beginPath(); ctx.arc(ax, ay0, 2.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = rgba(pal.text);
      ctx.font = '700 ' + fsName + 'px ' + fontFamily;
      ctx.textBaseline = 'alphabetic';
      var num = '0' + (LAYERS.length - k);
      ctx.fillStyle = rgba(pal.acc);
      ctx.fillText(num, labelX, ay + 4);
      var nw = ctx.measureText(num + '  ').width;
      ctx.fillStyle = rgba(pal.text);
      var nm = LAYERS[k].name.toUpperCase();
      if (ctx.measureText(nm).width > W - labelX - nw - 8) nm = LAYERS[k].short.toUpperCase();
      ctx.fillText(nm, labelX + nw, ay + 4);
      ctx.font = '500 ' + fsTech + 'px ' + fontFamily;
      ctx.fillStyle = rgba(pal.text, 0.6);
      var tech = LAYERS[k].tech;
      var room = W - labelX - 8;
      while (ctx.measureText(tech).width > room && tech.indexOf(' · ') > 0) tech = tech.slice(0, tech.lastIndexOf(' · '));
      if (ctx.measureText(tech).width <= room) ctx.fillText(tech, labelX, ay + 4 + fsTech + 5);
      ctx.globalAlpha = 1;
    }

    // drawing caption
    ctx.font = '600 ' + (mobile ? 9.5 : 11) + 'px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = rgba(pal.text, 0.45);
    ctx.textAlign = 'center';
    ctx.fillText('FIG. 01 · INTEGRATED SYSTEM · ' + parts.toLocaleString('en-US') + ' PARTS', W / 2, H - 12);
    ctx.textAlign = 'left';
  }

  function drawParticles(cx, y, dt, reduce) {
    var hh = 2.5 * (S / 520);
    function p(u, v) { return [cx + (u - v) * S / 2, y + (u + v) * S / 4 - hh]; }
    ctx.lineWidth = mobile ? 1.6 : 1.8;
    ctx.lineCap = 'round';
    for (var i = 0; i < particles.length; i++) {
      var q = particles[i];
      if (!reduce) { q.u += q.sp * dt; if (q.u > 1) q.u -= 1; if (q.u < 0) q.u += 1; }
      var u = 0.08 + q.u * 0.84, v = 0.12 + q.lane * 0.14 + 0.03;
      var a = p(u, v), b = p(u + q.len * (q.sp > 0 ? -1 : 1), v);
      ctx.strokeStyle = rgba(q.c < 0.5 ? pal.acc : pal.acc2, 0.9);
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    }
    ctx.lineCap = 'butt';
  }

  /* ---------------- loop ---------------- */
  function loop(now) {
    var st = progress();
    if (!st.visible && !settling(st.p)) { running = false; return; }
    var dt = lastT ? Math.min(0.05, (now - lastT) / 1000) : 0;
    lastT = now;
    draw(false, dt);
    if (mqReduce.matches) { running = false; return; }
    requestAnimationFrame(loop);
  }
  function kick() {
    if (running) return;
    running = true; lastT = 0;
    requestAnimationFrame(loop);
  }
  window.addEventListener('scroll', kick, { passive: true });

  var lastW = 0, lastH = 0, rt;
  function maybeRebuild() {
    var r = canvas.getBoundingClientRect();
    if (Math.abs(r.width - lastW) > 2 || Math.abs(r.height - lastH) > 40) {
      lastW = r.width; lastH = r.height;
      build();
    }
    kick();
  }
  window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(maybeRebuild, 150); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { draw(true); });

  // Redraw in the new colours as soon as the theme changes (before the wipe's snapshot)
  new MutationObserver(function () { if (layers.length) build(); }).observe(doc, { attributes: true, attributeFilter: ['data-theme'] });
  if (mqReduce.addEventListener) mqReduce.addEventListener('change', function () { if (layers.length) build(); kick(); });

  // Build lazily, just before the section scrolls into view
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (en) {
      if (en[0].isIntersecting) {
        if (!layers.length) { var r = canvas.getBoundingClientRect(); lastW = r.width; lastH = r.height; build(); }
        kick();
      }
    }, { rootMargin: '600px 0px' });
    io.observe(section);
  } else {
    build(); kick();
  }
})();
