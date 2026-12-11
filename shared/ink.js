/* Draws the hand-made parts of the page: wobbly boxes, strike-throughs and
   underlines as SVG paths, and runs the three-frame "boil".
   Usage in HTML:
     data-box            a drawn rectangle around the element
     data-box data-boil  same, redrawn in three versions that cycle
     data-box data-dash  dashed outline
     data-box data-cross adds a drawn X across it
     data-strike         a drawn line through inline text
     data-under          a drawn line under inline text */
(function () {
  var NS = 'http://www.w3.org/2000/svg';
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function rng(s) {
    return function () {
      s |= 0; s = s + 0x6D2B79F5 | 0;
      var t = Math.imul(s ^ s >>> 15, 1 | s);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  // One pen stroke from A to B that drifts a little off the straight line.
  function stroke(x1, y1, x2, y2, r, j) {
    var len = Math.hypot(x2 - x1, y2 - y1) || 1;
    var n = Math.max(2, Math.round(len / 46));
    var nx = -(y2 - y1) / len, ny = (x2 - x1) / len;
    var pts = [];
    for (var i = 0; i <= n; i++) {
      var t = i / n, o = (r() - 0.5) * 2 * j;
      pts.push([x1 + (x2 - x1) * t + nx * o, y1 + (y2 - y1) * t + ny * o]);
    }
    var d = 'M' + pts[0][0].toFixed(1) + ' ' + pts[0][1].toFixed(1);
    for (var k = 1; k < pts.length - 1; k++) {
      var mx = (pts[k][0] + pts[k + 1][0]) / 2, my = (pts[k][1] + pts[k + 1][1]) / 2;
      d += ' Q' + pts[k][0].toFixed(1) + ' ' + pts[k][1].toFixed(1) + ' ' + mx.toFixed(1) + ' ' + my.toFixed(1);
    }
    var l = pts[pts.length - 1];
    return d + ' L' + l[0].toFixed(1) + ' ' + l[1].toFixed(1) + ' ';
  }

  // Four separate strokes with corners that overshoot, like a box drawn by hand.
  function rect(w, h, r, j, p) {
    function c() { return (r() - 0.5) * 5; }
    function ov() { return 2 + r() * 6; }
    var a = [p + c(), p + c()], b = [w - p + c(), p + c()], d = [w - p + c(), h - p + c()], e = [p + c(), h - p + c()];
    return stroke(a[0] - ov(), a[1], b[0] + ov(), b[1], r, j) +
           stroke(b[0], b[1] - ov(), d[0], d[1] + ov(), r, j) +
           stroke(d[0] + ov(), d[1], e[0] - ov(), e[1], r, j) +
           stroke(e[0], e[1] + ov(), a[0], a[1] - ov(), r, j);
  }

  function el(name, attrs) {
    var n = document.createElementNS(NS, name);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    return n;
  }

  var seedCount = 7;

  function drawBox(node) {
    var old = node.querySelector(':scope > .ink-box');
    if (old) old.remove();
    var w = node.offsetWidth, h = node.offsetHeight, pad = 12;
    if (!w || !h) return;
    if (!node.dataset.seed) node.dataset.seed = String(seedCount += 13);
    var seed = +node.dataset.seed;
    var svg = el('svg', { 'class': 'ink-svg ink-box', width: w + pad * 2, height: h + pad * 2, 'aria-hidden': 'true' });
    svg.style.left = -pad + 'px'; svg.style.top = -pad + 'px';
    var frames = node.hasAttribute('data-boil') && !still ? 3 : 1;
    var sw = node.dataset.w || 2.4;
    for (var f = 0; f < frames; f++) {
      var r = rng(seed + f * 101);
      var d = rect(w + pad * 2, h + pad * 2, r, 1.6, pad);
      if (node.hasAttribute('data-cross')) {
        d += stroke(pad + 14, pad + 12, w + pad - 12, h + pad - 14, r, 3) +
             stroke(w + pad - 16, pad + 10, pad + 12, h + pad - 10, r, 3);
      }
      var path = el('path', { d: d, 'stroke-width': sw });
      if (frames > 1) path.setAttribute('class', 'f' + f);
      if (node.hasAttribute('data-dash')) path.setAttribute('stroke-dasharray', '9 9');
      svg.appendChild(path);
    }
    node.appendChild(svg);
  }

  function drawLine(node, under) {
    var old = node.querySelector(':scope > .ink-line');
    if (old) old.remove();
    var w = node.offsetWidth, h = node.offsetHeight;
    if (!w) return;
    if (!node.dataset.seed) node.dataset.seed = String(seedCount += 13);
    var r = rng(+node.dataset.seed);
    var svg = el('svg', { 'class': 'ink-svg ink-line', width: w + 16, height: h, 'aria-hidden': 'true' });
    svg.style.left = '-8px'; svg.style.top = '0';
    var y1 = under ? h * 0.97 : h * (0.56 + r() * 0.06);
    var y2 = under ? h * 0.93 : h * (0.46 + r() * 0.06);
    var path = el('path', {
      d: stroke(0, y1, w + 16, y2, r, under ? 1.6 : 2.4),
      'stroke-width': node.dataset.w || Math.max(2.4, h * 0.055),
      pathLength: 1
    });
    svg.appendChild(path);
    node.appendChild(svg);
  }

  function drawAll() {
    document.querySelectorAll('[data-box]').forEach(drawBox);
    document.querySelectorAll('[data-strike]').forEach(function (n) { drawLine(n, false); });
    document.querySelectorAll('[data-under]').forEach(function (n) { drawLine(n, true); });
  }

  function init() {
    // Filters used by .wob, .boil and .stamp.
    var defs = el('svg', { width: 0, height: 0, 'aria-hidden': 'true' });
    defs.style.cssText = 'position:absolute;pointer-events:none';
    function filt(id, freq, seed, scale) {
      return '<filter id="' + id + '" x="-10%" y="-10%" width="120%" height="120%">' +
        '<feTurbulence type="fractalNoise" baseFrequency="' + freq + '" numOctaves="2" seed="' + seed + '" result="n"/>' +
        '<feDisplacementMap in="SourceGraphic" in2="n" scale="' + scale + '" xChannelSelector="R" yChannelSelector="G"/></filter>';
    }
    defs.innerHTML = filt('wob', 0.02, 4, 4.5) + filt('wob-s', 0.05, 9, 2.2) +
      filt('b0', 0.02, 2, 4.5) + filt('b1', 0.02, 22, 4.5) + filt('b2', 0.02, 47, 4.5);
    document.body.insertBefore(defs, document.body.firstChild);

    drawAll();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(drawAll);
    var t;
    window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(drawAll, 120); });

    // Strikes and underlines draw themselves in when they scroll into view.
    var lines = document.querySelectorAll('[data-strike], [data-under]');
    if ('IntersectionObserver' in window && !still) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('on'); io.unobserve(e.target); } });
      }, { threshold: 0.6 });
      lines.forEach(function (n) { io.observe(n); });
    } else {
      lines.forEach(function (n) { n.classList.add('on'); });
    }

    // Boil: step through three frames, about seven a second.
    var f = 0, root = document.documentElement;
    root.dataset.f = '0';
    if (!still) setInterval(function () { f = (f + 1) % 3; root.dataset.f = String(f); }, 140);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
