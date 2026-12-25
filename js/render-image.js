/* ===== SNH Backdrop Studio · 渲染引擎 · 图片 / 蒙版 / 扩图 ===== */
(function () {
  'use strict';

  var SNH = window.SNH;
  var M = SNH.model;
  var R = SNH.render;
  var _ = (SNH._r = SNH._r || {});
  var buildFilter = _.buildFilter;
  var fadeGradientFor = _.fadeGradientFor;
  var getGrainCanvas = _.getGrainCanvas;
  var makeCanvas = _.makeCanvas;
  var num = _.num;
  var paintImage = _.paintImage;
  var seededRand = _.seededRand;
  var tmpCanvas = _.tmpCanvas;
  var visibleRect = _.visibleRect;

  /* ---------- 图片蒙版预设 ---------- */
  var imageMaskCache = {};
  var imageMaskKeys = [];

  function imageMaskCfg(L) {
    var d = M.emptyImageMask();
    var m = L && L.mask;
    if (!m || typeof m !== 'object') return d;
    if (typeof m.preset === 'string') d.preset = m.preset;
    if (typeof m.edge === 'string') d.edge = m.edge;
    if (typeof m.size === 'number' && isFinite(m.size)) d.size = m.size;
    if (typeof m.offset === 'number' && isFinite(m.offset)) d.offset = m.offset;
    if (typeof m.feather === 'number' && isFinite(m.feather)) d.feather = m.feather;
    if (typeof m.rough === 'number' && isFinite(m.rough)) d.rough = m.rough;
    if (typeof m.seed === 'number' && isFinite(m.seed)) d.seed = m.seed;
    d.invert = !!m.invert;
    if (Array.isArray(m.strokes)) {
      d.strokes = [];
      for (var i = 0; i < m.strokes.length; i++) {
        var st = m.strokes[i];
        if (!st || typeof st !== 'object') continue;
        var sx = Number(st.x), sy = Number(st.y), sr = Number(st.r);
        if (!isFinite(sx) || !isFinite(sy) || !isFinite(sr)) continue;
        d.strokes.push({
          mode: st.mode === 'keep' ? 'keep' : 'erase',
          x: Math.max(0, Math.min(1, sx)),
          y: Math.max(0, Math.min(1, sy)),
          r: Math.max(0.002, Math.min(0.8, sr))
        });
      }
    }
    return d;
  }

  function imageMaskOn(L) {
    return !!(L && L.mask && L.mask.preset && L.mask.preset !== 'none');
  }

  // 平滑一维噪声：返回 t ∈ [0,1] 上的连续随机波动 [-1,1]，用于生成不规则边缘
  function maskNoise1D(rnd, n) {
    var pts = [];
    for (var i = 0; i < n; i++) pts.push(rnd() * 2 - 1);
    return function (t) {
      var x = Math.max(0, Math.min(0.9999, t)) * (n - 1);
      var i0 = Math.floor(x);
      var f = x - i0;
      var a = pts[i0];
      var b = pts[Math.min(n - 1, i0 + 1)];
      var s = (1 - Math.cos(f * Math.PI)) / 2;
      return a + (b - a) * s;
    };
  }

  function maskEllipse(c, cx, cy, rx, ry, rot) {
    c.save();
    c.translate(cx, cy);
    if (rot) c.rotate(rot);
    c.scale(1, ry / Math.max(0.001, rx));
    c.beginPath();
    c.arc(0, 0, Math.max(0.1, rx), 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  function maskPetal(c, cx, cy, len, wid, ang) {
    c.save();
    c.translate(cx, cy);
    c.rotate(ang);
    c.beginPath();
    c.moveTo(0, 0);
    c.bezierCurveTo(len * 0.35, -wid * 0.65, len * 0.85, -wid * 0.6, len, 0);
    c.bezierCurveTo(len * 0.85, wid * 0.6, len * 0.35, wid * 0.65, 0, 0);
    c.closePath();
    c.fill();
    c.restore();
  }

  function maskStar4(c, cx, cy, rLong, rShort, rot) {
    c.save();
    c.translate(cx, cy);
    c.rotate(rot);
    c.beginPath();
    c.moveTo(rLong, 0);
    c.lineTo(rShort, rShort);
    c.lineTo(0, rLong);
    c.lineTo(-rShort, rShort);
    c.lineTo(-rLong, 0);
    c.lineTo(-rShort, -rShort);
    c.lineTo(0, -rLong);
    c.lineTo(rShort, -rShort);
    c.closePath();
    c.fill();
    c.restore();
  }

  // 按边界函数从整条外侧边完整擦除：保证 0~mh 全高都有擦除，避免边角漏出图片
  function maskFillErasePoly(c, mw, mh, bound, step) {
    step = step || Math.max(3, mh / 90);
    c.beginPath();
    c.moveTo(-2, -4);
    for (var v = -step; v <= mh + step; v += step) {
      var vv = Math.max(0, Math.min(mh, v));
      c.lineTo(Math.max(mw * 0.02, bound(vv)), v);
    }
    c.lineTo(-2, mh + 4);
    c.closePath();
    c.fill();
  }

  // 先擦出一段实心带，再叠加向右渐隐的线性渐变，避免外边缘残留亮点
  function maskSoftBase(c, mw, mh, hold, far) {
    c.fillRect(0, 0, hold, mh);
    far = Math.max(hold + 2, far);
    var g = c.createLinearGradient(hold, 0, far, 0);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.35, 'rgba(0,0,0,.72)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(hold, 0, mw - hold, mh);
    c.fillStyle = '#ffffff';
  }

  // 羽化时先复制边缘像素再模糊，避免画布边界被模糊影响，只羽化内部切边
  function maskBlurEdges(cv, br) {
    var w = cv.width;
    var h = cv.height;
    var pad = Math.max(1, Math.ceil(br * 3));
    var padded = makeCanvas(w + pad * 2, h + pad * 2);
    var pc = padded.getContext('2d');
    pc.setTransform(1, 0, 0, 1, 0, 0);
    pc.drawImage(cv, pad, pad);
    pc.drawImage(cv, 0, 0, 1, h, 0, pad, pad, h);
    pc.drawImage(cv, w - 1, 0, 1, h, pad + w, pad, pad, h);
    pc.drawImage(cv, 0, 0, w, 1, pad, 0, w, pad);
    pc.drawImage(cv, 0, h - 1, w, 1, pad, pad + h, w, pad);
    pc.drawImage(cv, 0, 0, 1, 1, 0, 0, pad, pad);
    pc.drawImage(cv, w - 1, 0, 1, 1, pad + w, 0, pad, pad);
    pc.drawImage(cv, 0, h - 1, 1, 1, 0, pad + h, pad, pad);
    pc.drawImage(cv, w - 1, h - 1, 1, 1, pad + w, pad + h, pad, pad);
    var out = makeCanvas(w, h);
    var oc = out.getContext('2d');
    oc.setTransform(1, 0, 0, 1, 0, 0);
    oc.filter = 'blur(' + br.toFixed(2) + 'px)';
    oc.drawImage(padded, -pad, -pad);
    return out;
  }

  // 笔刷擦除：硬毛刷刷出的不规则边界 + 干刷飞白 + 飞溅墨点
  function drawMaskBrush(c, mw, mh, base, rough, rnd) {
    var amp = mw * (0.05 + (rough / 100) * 0.2);
    var slant = (rnd() > 0.5 ? 1 : -1) * mw * (0.08 + (rough / 100) * 0.22);
    var n1 = maskNoise1D(rnd, 5);
    var n2 = maskNoise1D(rnd, 13);
    function bound(v) {
      var t = mh ? v / mh : 0;
      var b = base + slant * (t - 0.5) + amp * (n1(t) * 0.75 + n2(t) * 0.35);
      return Math.max(mw * 0.03, Math.min(mw * 0.97, b));
    }
    var step = Math.max(3, mh / 90);
    c.beginPath();
    c.moveTo(-2, -4);
    for (var v = -step; v <= mh + step; v += step) {
      var vv = Math.max(0, Math.min(mh, v));
      c.lineTo(bound(vv), v);
    }
    c.lineTo(-2, mh + 4);
    c.closePath();
    c.fill();
    // 干刷飞白细线：从擦除区向保留区延伸
    var streakN = Math.round(10 + (rough / 100) * 22);
    c.lineCap = 'round';
    for (var si = 0; si < streakN; si++) {
      var sv = rnd() * mh;
      var sb = bound(sv);
      var u0 = rnd() * sb * 0.7;
      var u1 = sb + amp * (0.15 + rnd() * 1.5);
      if (rnd() < 0.25) {
        u0 = sb * (0.6 + rnd() * 0.5);
        u1 = sb + amp * (0.5 + rnd() * 2);
      }
      u1 = Math.min(mw * 1.04, u1);
      c.globalAlpha = 0.3 + rnd() * 0.55;
      c.lineWidth = Math.max(0.8, mh * (0.003 + rnd() * 0.01));
      c.beginPath();
      c.moveTo(u0, sv);
      c.quadraticCurveTo((u0 + u1) / 2, sv + (rnd() - 0.5) * amp * 0.5, u1, sv + (rnd() - 0.5) * c.lineWidth * 3);
      c.stroke();
    }
    // 飞溅墨点
    var dots = Math.round(18 + (rough / 100) * 50);
    for (var di = 0; di < dots; di++) {
      var dv = rnd() * mh;
      var db = bound(dv);
      var spread = amp * (1.2 + rnd() * 2.2) + mw * 0.04;
      var du = db + (rnd() * 2 - 1) * spread * 0.85;
      if (du < -4 || du > mw + 4) continue;
      var dr = Math.max(0.7, Math.min(mh, mw) * (0.003 + Math.pow(rnd(), 2.2) * 0.028));
      c.globalAlpha = 0.35 + rnd() * 0.65;
      if (rnd() < 0.25) maskEllipse(c, du, dv, dr * (1.4 + rnd() * 1.6), dr * 0.6, (rnd() - 0.5) * 0.8);
      else {
        c.beginPath();
        c.arc(du, dv, dr, 0, Math.PI * 2);
        c.fill();
      }
    }
    // 大墨点
    for (var bi = 0; bi < 3; bi++) {
      var bu = rnd() * base * 1.4;
      var bv = rnd() * mh;
      c.globalAlpha = 0.8 + rnd() * 0.2;
      c.beginPath();
      c.arc(bu, bv, Math.max(1.2, mh * (0.012 + rnd() * 0.022)), 0, Math.PI * 2);
      c.fill();
    }
    c.globalAlpha = 1;
  }

  // 泼墨墨迹：圆润不规则的墨迹主体 + 飞溅墨滴 + 少量墨丝，左侧整边完全擦除不漏点
  function drawMaskInk(c, mw, mh, base, rough, rnd) {
    var amp = mw * (0.04 + (rough / 100) * 0.11);
    var n1 = maskNoise1D(rnd, 3);
    var n2 = maskNoise1D(rnd, 8);
    var n3 = maskNoise1D(rnd, 17);
    var baseBound = base * 0.66;
    function bound(v) {
      var t = mh ? Math.max(0, Math.min(1, v / mh)) : 0;
      var b = baseBound + amp * (n1(t) * 0.9 + n2(t) * 0.45) + amp * 0.25 * n3(t);
      return Math.max(mw * 0.03, Math.min(mw * 0.92, b));
    }
    maskFillErasePoly(c, mw, mh, bound, Math.max(3, mh / 110));
    // 圆润墨团：贴着边界叠加，与主体连成一片
    var lobes = Math.round(4 + (rough / 100) * 4);
    for (var i = 0; i < lobes; i++) {
      var lv = mh * ((i + 0.5) / lobes) + (rnd() - 0.5) * mh * 0.1;
      var lb = bound(Math.max(0, Math.min(mh, lv)));
      var rx = Math.max(2, base * (0.16 + rnd() * 0.16));
      var ry = Math.max(2, mh * (0.07 + rnd() * 0.09));
      maskEllipse(c, lb - rx * 0.35, lv, rx, ry, (rnd() - 0.5) * 0.35);
    }
    // 边缘细小起伏
    var bumps = Math.round(10 + (rough / 100) * 22);
    for (var b = 0; b < bumps; b++) {
      var pbv = rnd() * mh;
      var pbu = bound(pbv) + (rnd() - 0.5) * amp * 0.9;
      c.globalAlpha = 0.75 + rnd() * 0.25;
      c.beginPath();
      c.arc(Math.max(2, pbu), pbv, Math.max(0.8, mh * (0.006 + rnd() * 0.02)), 0, Math.PI * 2);
      c.fill();
    }
    // 飞溅墨滴
    var drops = Math.round(26 + (rough / 100) * 54);
    for (var d = 0; d < drops; d++) {
      var dv = rnd() * mh;
      var len = Math.pow(rnd(), 1.6) * base * 1.25;
      var du = bound(dv) + len;
      if (du > mw * 0.98) continue;
      var dr = Math.max(0.6, Math.min(mw, mh) * (0.002 + Math.pow(rnd(), 2.6) * 0.028));
      c.globalAlpha = 0.45 + rnd() * 0.55;
      if (rnd() < 0.28) maskEllipse(c, du, dv, dr * (1.3 + rnd() * 1.8), dr * 0.62, (rnd() - 0.5) * 0.9);
      else {
        c.beginPath();
        c.arc(du, dv, dr, 0, Math.PI * 2);
        c.fill();
      }
    }
    // 少量墨丝
    var wisps = Math.round(5 + (rough / 100) * 8);
    c.lineCap = 'round';
    for (var wi = 0; wi < wisps; wi++) {
      var wv = rnd() * mh;
      var wb = bound(wv);
      var wl = base * (0.25 + rnd() * 0.55);
      c.globalAlpha = 0.25 + rnd() * 0.35;
      c.lineWidth = Math.max(0.7, mh * (0.003 + rnd() * 0.008));
      c.beginPath();
      c.moveTo(wb * 0.5, wv);
      c.quadraticCurveTo(wb + wl * 0.5, wv + (rnd() - 0.5) * mh * 0.05,
        Math.min(mw, wb + wl), wv + (rnd() - 0.5) * mh * 0.09);
      c.stroke();
    }
    c.globalAlpha = 1;
  }

  // 喷溅雾化：外侧实心后由密到疏的细密喷雾点
  function drawMaskSpray(c, mw, mh, base, rough, rnd) {
    var hold = base * 0.5;
    var far = Math.min(mw * 1.05, base * 1.55);
    maskSoftBase(c, mw, mh, hold, far);
    var count = Math.round(260 + (rough / 100) * 520);
    for (var i = 0; i < count; i++) {
      var t = Math.pow(rnd(), 1.6);
      var du = hold * 0.6 + t * (far - hold * 0.6);
      if (du > mw * 0.99) continue;
      var dv = rnd() * mh;
      var dr = Math.max(0.45, mh * (0.0015 + Math.pow(rnd(), 3) * 0.012) * (1.15 - t * 0.6));
      c.globalAlpha = (0.25 + rnd() * 0.65) * (1 - t * 0.55);
      c.beginPath();
      c.arc(du, dv, dr, 0, Math.PI * 2);
      c.fill();
    }
    var big = Math.round(6 + (rough / 100) * 14);
    for (var j = 0; j < big; j++) {
      var bv = rnd() * mh;
      var bu = hold * 0.4 + rnd() * (far - hold * 0.4);
      c.globalAlpha = 0.5 + rnd() * 0.45;
      c.beginPath();
      c.arc(bu, bv, Math.max(1, mh * (0.005 + Math.pow(rnd(), 2) * 0.018)), 0, Math.PI * 2);
      c.fill();
    }
    c.globalAlpha = 1;
  }

  // 墨染晕开：实心墨色向外柔和晕染，带水墨晕边与细微墨点
  function drawMaskInkBleed(c, mw, mh, base, feather, rough, rnd) {
    var hold = base * 0.42;
    var far = Math.min(mw * 1.05, base * (1.35 + (feather / 100) * 0.35));
    maskSoftBase(c, mw, mh, hold, far);
    var n1 = maskNoise1D(rnd, 4);
    var n2 = maskNoise1D(rnd, 11);
    var blooms = Math.round(10 + (rough / 100) * 16);
    for (var i = 0; i < blooms; i++) {
      var bv = rnd() * mh;
      var bt = Math.max(0, Math.min(1, bv / mh));
      var bu = hold * 0.6 + base * (0.45 + 0.3 * (n1(bt) * 0.5 + 0.5)) + rnd() * base * 0.35;
      var br = Math.max(2, mw * (0.05 + rnd() * 0.13) * (0.7 + (rough / 100) * 0.6));
      var bg = c.createRadialGradient(bu, bv, 0, bu, bv, br);
      var a = Math.max(0.08, Math.min(0.6, 0.18 + rnd() * 0.3 + 0.12 * n2(bt)));
      bg.addColorStop(0, 'rgba(0,0,0,' + a.toFixed(2) + ')');
      bg.addColorStop(0.55, 'rgba(0,0,0,' + Math.max(0.03, a * 0.4).toFixed(2) + ')');
      bg.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = bg;
      c.beginPath();
      c.arc(bu, bv, br, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = '#ffffff';
    var specks = Math.round(15 + (rough / 100) * 35);
    for (var s = 0; s < specks; s++) {
      var su = hold * 0.5 + rnd() * (far - hold * 0.5);
      if (su > mw * 0.98) continue;
      c.globalAlpha = 0.15 + rnd() * 0.3;
      c.beginPath();
      c.arc(su, rnd() * mh, Math.max(0.5, mh * (0.0015 + Math.pow(rnd(), 2.2) * 0.008)), 0, Math.PI * 2);
      c.fill();
    }
    c.globalAlpha = 1;
  }

  // 墨滴流淌：外侧实心区延伸出圆头流挂墨柱与末端墨珠
  function drawMaskDrip(c, mw, mh, base, rough, rnd) {
    var hold = base * 0.52;
    var n1 = maskNoise1D(rnd, 5);
    function bound(v) { return Math.max(mw * 0.025, hold + mw * 0.025 * n1(v / mh)); }
    maskFillErasePoly(c, mw, mh, bound, Math.max(3, mh / 80));
    var count = Math.round(5 + (rough / 100) * 6);
    c.lineCap = 'round';
    for (var i = 0; i < count; i++) {
      var v = mh * ((i + 0.5) / count) + (rnd() - 0.5) * mh * 0.08;
      var len = base * (0.45 + rnd() * 0.95);
      var w = Math.max(2.2, mh * (0.025 + rnd() * 0.03));
      var wob = (rnd() - 0.5) * mh * 0.05;
      var ex = Math.min(mw * 0.95, hold + len);
      c.lineWidth = w;
      c.beginPath();
      c.moveTo(hold * 0.55, v);
      c.quadraticCurveTo(hold + len * 0.45, v + wob * 0.5, ex, v + wob);
      c.stroke();
      var ey = v + wob;
      c.globalAlpha = 0.9 + rnd() * 0.1;
      c.beginPath();
      c.arc(ex, ey, w * (0.55 + rnd() * 0.25), 0, Math.PI * 2);
      c.fill();
      if (rnd() < 0.45) {
        var dx = ex + w * (0.8 + rnd() * 1.1);
        if (dx < mw * 0.98) {
          c.beginPath();
          c.arc(dx, ey + (rnd() - 0.5) * w * 0.4, Math.max(0.8, w * 0.18), 0, Math.PI * 2);
          c.fill();
        }
      }
    }
    var dots = Math.round(12 + (rough / 100) * 26);
    for (var d = 0; d < dots; d++) {
      var dv = rnd() * mh;
      var du = hold + rnd() * base * 1.3;
      if (du > mw * 0.98) continue;
      c.globalAlpha = 0.4 + rnd() * 0.5;
      c.beginPath();
      c.arc(du, dv, Math.max(0.6, mh * (0.002 + Math.pow(rnd(), 2.2) * 0.012)), 0, Math.PI * 2);
      c.fill();
    }
    c.globalAlpha = 1;
  }

  // 撕纸毛边：高频锯齿撕裂边缘 + 纸纤维毛刺 + 碎屑
  function drawMaskTorn(c, mw, mh, base, rough, rnd) {
    var amp = mw * (0.035 + (rough / 100) * 0.13);
    var n1 = maskNoise1D(rnd, 7);
    var n2 = maskNoise1D(rnd, 23);
    function bound(v) {
      var t = Math.max(0, Math.min(1, v / mh));
      var b = base + amp * (n1(t) * 0.9 + n2(t) * 0.55 + (rnd() - 0.5) * 0.32);
      return Math.max(mw * 0.03, Math.min(mw * 0.96, b));
    }
    var step = Math.max(2, mh / 160);
    c.beginPath();
    c.moveTo(-2, -2);
    for (var v = -step; v <= mh + step; v += step) {
      var vv = Math.max(0, Math.min(mh, v));
      c.lineTo(bound(vv), v);
    }
    c.lineTo(-2, mh + 2);
    c.closePath();
    c.fill();
    var fibers = Math.round(24 + (rough / 100) * 60);
    c.lineCap = 'round';
    for (var i = 0; i < fibers; i++) {
      var fv = rnd() * mh;
      var fb = bound(fv);
      var len = mw * (0.015 + rnd() * 0.09);
      c.globalAlpha = 0.35 + rnd() * 0.55;
      c.lineWidth = Math.max(0.6, Math.min(mw, mh) * (0.0015 + rnd() * 0.004));
      c.beginPath();
      c.moveTo(fb - rnd() * mw * 0.01, fv);
      c.lineTo(fb + len * rnd(), fv + (rnd() - 0.5) * len * 0.8);
      c.stroke();
    }
    var debris = Math.round(12 + (rough / 100) * 30);
    for (var d = 0; d < debris; d++) {
      var dv = rnd() * mh;
      var du = bound(dv) + mw * (0.01 + rnd() * 0.16);
      if (du > mw) continue;
      c.globalAlpha = 0.4 + rnd() * 0.6;
      var dr = Math.max(0.6, Math.min(mw, mh) * (0.002 + Math.pow(rnd(), 2) * 0.012));
      maskEllipse(c, du, dv, dr * (1 + rnd() * 1.5), dr * 0.7, rnd() * 3.14);
    }
    c.globalAlpha = 1;
  }

  // 手工毛边：柔和起伏的手工纸边 + 细密绒毛纤维
  function drawMaskDeckle(c, mw, mh, base, rough, rnd) {
    var amp = mw * (0.025 + (rough / 100) * 0.07);
    var n1 = maskNoise1D(rnd, 9);
    var n2 = maskNoise1D(rnd, 31);
    function bound(v) {
      var t = v / mh;
      var b = base + amp * (n1(t) * 0.8 + n2(t) * 0.35);
      return Math.max(mw * 0.03, Math.min(mw * 0.95, b));
    }
    maskFillErasePoly(c, mw, mh, bound, Math.max(2, mh / 200));
    var fuzz = Math.round(70 + (rough / 100) * 90);
    c.lineCap = 'round';
    for (var i = 0; i < fuzz; i++) {
      var fv = rnd() * mh;
      var fb = bound(fv);
      var len = mw * (0.008 + rnd() * 0.035);
      c.globalAlpha = 0.2 + rnd() * 0.45;
      c.lineWidth = Math.max(0.5, mh * (0.001 + rnd() * 0.0025));
      c.beginPath();
      c.moveTo(fb - len * 0.2, fv);
      c.lineTo(fb + len * (0.4 + rnd() * 0.8), fv + (rnd() - 0.5) * len * 1.4);
      c.stroke();
    }
    var dust = Math.round(14 + (rough / 100) * 26);
    for (var d = 0; d < dust; d++) {
      var dv = rnd() * mh;
      var du = bound(dv) + rnd() * mw * 0.08;
      if (du > mw) continue;
      c.globalAlpha = 0.25 + rnd() * 0.4;
      c.beginPath();
      c.arc(du, dv, Math.max(0.4, mh * (0.001 + Math.pow(rnd(), 2) * 0.006)), 0, Math.PI * 2);
      c.fill();
    }
    c.globalAlpha = 1;
  }

  // 斜向切边：光滑干净的斜切直线，粗糙强度控制斜切角度（0° 平行于边，越大越接近垂直/水平）
  function drawMaskDiagonal(c, mw, mh, base, rough, rnd) {
    var dir = rnd() > 0.5 ? 1 : -1;
    // 0~100 映射到 0°~89°：0 = 平行切边（竖直），越大越接近垂直/水平切边
    var angle = (Math.max(0, Math.min(100, rough)) / 100) * (89 * Math.PI / 180);
    var slope = Math.tan(angle) * dir;
    var mid = base * 0.85;
    function bound(v) {
      var dv = (mh ? v / mh : 0) - 0.5;
      return Math.max(mw * 0.03, Math.min(mw * 0.9, mid + slope * mh * dv));
    }
    maskFillErasePoly(c, mw, mh, bound, Math.max(1.2, mh / 140));
  }

  // 波浪边：平滑起伏的波浪裁切 + 轻微颗粒
  function drawMaskWave(c, mw, mh, base, rough, rnd) {
    var waves = 1.5 + rnd() * 1.5;
    var phase = rnd() * Math.PI * 2;
    var amp = mw * (0.05 + (rough / 100) * 0.12);
    function bound(v) {
      var t = (v / mh) * Math.PI * 2;
      var b = base * 0.82 + amp * (Math.sin(t * waves + phase) * 0.75 + Math.sin(t * 0.5 + phase * 0.7) * 0.25);
      return Math.max(mw * 0.03, Math.min(mw * 0.92, b));
    }
    maskFillErasePoly(c, mw, mh, bound, Math.max(2, mh / 140));
    var n = Math.round(12 + (rough / 100) * 20);
    for (var i = 0; i < n; i++) {
      var v = rnd() * mh;
      var u = bound(v) + mw * (0.004 + rnd() * 0.018);
      if (u > mw) continue;
      c.globalAlpha = 0.25 + rnd() * 0.35;
      c.beginPath();
      c.arc(u, v, Math.max(0.5, mh * (0.0015 + Math.pow(rnd(), 2) * 0.006)), 0, Math.PI * 2);
      c.fill();
    }
    c.globalAlpha = 1;
  }

  // 浪花：起伏的浪涌边界 + 成簇泡沫气泡 + 飞溅水沫
  function drawMaskFoam(c, mw, mh, base, rough, rnd) {
    var hold = base * 0.42;
    var n1 = maskNoise1D(rnd, 3);
    var n2 = maskNoise1D(rnd, 13);
    var crest = base * 0.42;
    var waves = 1 + rnd();
    var phase = rnd() * Math.PI * 2;
    function bound(v) {
      var t = mh ? v / mh : 0;
      var big = Math.sin(t * Math.PI * 2 * waves + phase) * 0.5 + 0.5;
      var b = hold + crest * (big * 0.75 + 0.25 * n1(t)) + base * 0.12 * n2(t);
      return Math.max(mw * 0.03, Math.min(mw * 0.88, b));
    }
    maskFillErasePoly(c, mw, mh, bound, Math.max(2, mh / 160));
    var clusters = Math.round(7 + (rough / 100) * 9);
    var minDim = Math.min(mw, mh);
    for (var i = 0; i < clusters; i++) {
      var cv = mh * ((i + 0.5) / clusters) + (rnd() - 0.5) * mh * 0.08;
      var cb = bound(Math.max(0, Math.min(mh, cv)));
      var bubbles = Math.round(5 + rnd() * 8);
      for (var j = 0; j < bubbles; j++) {
        var ang = rnd() * Math.PI * 2;
        var dist = Math.pow(rnd(), 0.7) * base * 0.42;
        var bx = cb + Math.cos(ang) * dist * 0.55 + base * 0.05;
        var by = cv + Math.sin(ang) * dist + (rnd() - 0.5) * mh * 0.05;
        if (bx < 2 || bx > mw * 0.97 || by < 0 || by > mh) continue;
        var br = Math.max(1, minDim * (0.008 + Math.pow(rnd(), 1.8) * 0.045));
        c.globalAlpha = 0.55 + rnd() * 0.45;
        c.beginPath();
        c.arc(bx, by, br, 0, Math.PI * 2);
        c.fill();
      }
    }
    var spray = Math.round(30 + (rough / 100) * 60);
    for (var s = 0; s < spray; s++) {
      var sv = rnd() * mh;
      var sb = bound(sv) + base * (0.02 + Math.pow(rnd(), 1.6) * 0.55);
      if (sb > mw * 0.98) continue;
      c.globalAlpha = 0.35 + rnd() * 0.55;
      c.beginPath();
      c.arc(sb, sv + (rnd() - 0.5) * mh * 0.05,
        Math.max(0.5, minDim * (0.0015 + Math.pow(rnd(), 2.4) * 0.014)), 0, Math.PI * 2);
      c.fill();
    }
    c.globalAlpha = 1;
  }

  // 剑影：弧形剑气斩击缺口 + 平行剑气残影 + 火星
  function drawMaskSword(c, mw, mh, base, rough, rnd) {
    var hold = base * 0.28;
    var depth = base * 0.85;
    var bend = (rnd() > 0.5 ? 1 : -1) * base * 0.32;
    var curve = 1.4 + rnd() * 0.9;
    function bound(v) {
      var t = Math.max(0, Math.min(1, v / mh));
      var arc = Math.pow(Math.sin(t * Math.PI), curve);
      var b = hold + depth * arc * 0.72 + bend * (t - 0.5) * arc;
      return Math.max(mw * 0.03, Math.min(mw * 0.88, b));
    }
    maskFillErasePoly(c, mw, mh, bound, Math.max(1.5, mh / 260));
    var trails = Math.round(2 + (rough / 100) * 3);
    c.lineCap = 'round';
    for (var i = 0; i < trails; i++) {
      var offset = base * (0.12 + i * 0.16 + rnd() * 0.08);
      var arcLen = 0.25 + rnd() * 0.25;
      var midV = mh * (0.35 + rnd() * 0.3);
      c.globalAlpha = Math.max(0.18, 0.5 - i * 0.13);
      c.lineWidth = Math.max(1, Math.min(mw, mh) * (0.006 + rnd() * 0.012));
      c.beginPath();
      var segs = 18;
      for (var k = 0; k <= segs; k++) {
        var vv = Math.max(0, Math.min(mh, midV + (k / segs - 0.5) * mh * arcLen * 1.4));
        var arc2 = Math.pow(Math.sin((vv / mh) * Math.PI), 1.5);
        var x = bound(vv) + offset * (0.3 + 0.7 * arc2);
        if (x > mw * 0.97) x = mw * 0.97;
        if (k === 0) c.moveTo(x, vv);
        else c.lineTo(x, vv);
      }
      c.stroke();
    }
    var sparks = Math.round(18 + (rough / 100) * 34);
    for (var s = 0; s < sparks; s++) {
      var sv = rnd() * mh;
      var sx = bound(sv) + base * (0.05 + Math.pow(rnd(), 1.8) * 0.65);
      if (sx > mw * 0.96) continue;
      var sl = Math.min(mw, mh) * (0.006 + Math.pow(rnd(), 2) * 0.03);
      c.globalAlpha = 0.4 + rnd() * 0.5;
      maskEllipse(c, sx, sv, sl * (1.2 + rnd() * 2), Math.max(0.6, sl * 0.25), -0.5 + rnd() * 0.25);
    }
    c.globalAlpha = 1;
  }

  // 烈焰：起伏火舌与卷曲的火苗尖端 + 飞散火星
  function drawMaskFlame(c, mw, mh, base, rough, rnd) {
    var hold = base * 0.34;
    c.fillRect(0, 0, hold, mh);
    var n1 = maskNoise1D(rnd, 4);
    var n2 = maskNoise1D(rnd, 10);
    function bound(v) {
      var t = v / mh;
      return Math.max(mw * 0.03, hold + base * 0.16 * (0.5 + 0.5 * n1(t)) + base * 0.08 * n2(t));
    }
    maskFillErasePoly(c, mw, mh, bound, Math.max(3, mh / 100));
    var tongues = Math.round(6 + (rough / 100) * 7);
    for (var i = 0; i < tongues; i++) {
      var tv = mh * ((i + 0.5) / tongues) + (rnd() - 0.5) * mh * 0.06;
      var len = base * (0.55 + rnd() * 0.95);
      var wid = mh * (0.05 + rnd() * 0.07);
      var curl = (rnd() - 0.5) * mh * 0.14;
      var x0 = hold * 0.85;
      var ex = Math.min(mw * 0.94, x0 + len);
      c.globalAlpha = 0.8 + rnd() * 0.2;
      c.beginPath();
      c.moveTo(x0, tv - wid * 0.5);
      c.bezierCurveTo(x0 + len * 0.3, tv - wid * 0.62, x0 + len * 0.68, tv + curl * 0.35 - wid * 0.15, ex, tv + curl);
      c.bezierCurveTo(x0 + len * 0.62, tv + curl * 0.45 + wid * 0.32, x0 + len * 0.25, tv + wid * 0.56, x0, tv + wid * 0.5);
      c.closePath();
      c.fill();
    }
    var small = Math.round(8 + (rough / 100) * 10);
    for (var j = 0; j < small; j++) {
      var sv = rnd() * mh;
      var sl = base * (0.25 + rnd() * 0.45);
      var sw = mh * (0.025 + rnd() * 0.035);
      var sx0 = hold * 0.9;
      var sEx = Math.min(mw * 0.96, sx0 + sl);
      var cur = (rnd() - 0.5) * mh * 0.1;
      c.globalAlpha = 0.65 + rnd() * 0.35;
      c.beginPath();
      c.moveTo(sx0, sv - sw / 2);
      c.quadraticCurveTo(sx0 + sl * 0.55, sv - sw * 0.55 + cur * 0.4, sEx, sv + cur);
      c.quadraticCurveTo(sx0 + sl * 0.5, sv + sw * 0.6 + cur * 0.3, sx0, sv + sw / 2);
      c.closePath();
      c.fill();
    }
    var sparks = Math.round(16 + (rough / 100) * 35);
    for (var s = 0; s < sparks; s++) {
      var spv = rnd() * mh;
      var spu = hold + rnd() * base * 1.5;
      if (spu > mw * 0.97) continue;
      c.globalAlpha = 0.35 + rnd() * 0.55;
      c.beginPath();
      c.arc(spu, spv, Math.max(0.6, mh * (0.002 + Math.pow(rnd(), 2.2) * 0.014)), 0, Math.PI * 2);
      c.fill();
    }
    c.globalAlpha = 1;
  }

  // 羽毛边：一片片层叠的羽毛轮廓 + 羽尖绒毛
  function drawMaskFeather(c, mw, mh, base, rough, rnd) {
    var hold = base * 0.36;
    maskFillErasePoly(c, mw, mh, function (v) {
      var t = v / mh;
      return Math.max(mw * 0.03, hold + base * 0.1 * Math.sin(t * Math.PI * 3 + 1.2));
    }, Math.max(3, mh / 100));
    var count = Math.round(5 + (rough / 100) * 4);
    var minDim = Math.min(mw, mh);
    for (var i = 0; i < count; i++) {
      var fv = mh * ((i + 0.5) / count) + (rnd() - 0.5) * mh * 0.06;
      var flen = base * (0.55 + rnd() * 0.6);
      var fw = mh * (0.055 + rnd() * 0.035);
      var tilt = (rnd() - 0.5) * 0.35;
      var cx = hold * 0.7 + flen * 0.5;
      c.globalAlpha = 0.85 + rnd() * 0.15;
      maskEllipse(c, cx, fv, flen * 0.5, fw, tilt);
      var tipx = Math.min(mw * 0.96, cx + Math.cos(tilt) * flen * 0.46);
      var tipy = fv + Math.sin(tilt) * flen * 0.46;
      var barbs = Math.round(6 + rnd() * 6);
      c.lineCap = 'round';
      for (var b = 0; b < barbs; b++) {
        var ba = tilt - 0.5 + rnd() * 0.9;
        var bl = minDim * (0.015 + rnd() * 0.06);
        c.globalAlpha = 0.25 + rnd() * 0.4;
        c.lineWidth = Math.max(0.5, mh * (0.0015 + rnd() * 0.003));
        c.beginPath();
        c.moveTo(tipx, tipy + (rnd() - 0.5) * fw * 0.4);
        c.lineTo(tipx + Math.cos(ba) * bl, tipy + Math.sin(ba) * bl);
        c.stroke();
      }
    }
    var down = Math.round(10 + (rough / 100) * 20);
    for (var d = 0; d < down; d++) {
      var dv = rnd() * mh;
      var du = hold + rnd() * base * 1.25;
      if (du > mw * 0.98) continue;
      c.globalAlpha = 0.3 + rnd() * 0.4;
      maskEllipse(c, du, dv, minDim * (0.004 + rnd() * 0.018),
        Math.max(0.6, mh * 0.008 * (0.4 + rnd() * 0.6)), (rnd() - 0.5) * 1.2);
    }
    c.globalAlpha = 1;
  }

  // 花瓣边：成簇盛放的花瓣轮廓 + 飘散的小花瓣
  function drawMaskPetal(c, mw, mh, base, rough, rnd) {
    var hold = base * 0.34;
    maskFillErasePoly(c, mw, mh, function (v) {
      var t = v / mh;
      return Math.max(mw * 0.03, hold + base * 0.08 * Math.sin(t * Math.PI * 4 + 0.8));
    }, Math.max(3, mh / 100));
    var groups = Math.round(4 + (rough / 100) * 4);
    for (var i = 0; i < groups; i++) {
      var gv = mh * ((i + 0.5) / groups) + (rnd() - 0.5) * mh * 0.06;
      var gu = hold * 0.55;
      var baseAng = (rnd() - 0.5) * 0.25;
      for (var p = 0; p < 3; p++) {
        var ang = baseAng + (p - 1) * (0.32 + rnd() * 0.08);
        var len = Math.min(mw * 0.55 - gu, base * (0.52 + rnd() * 0.32));
        var wid = mh * (0.075 + rnd() * 0.045);
        c.globalAlpha = 0.85 + rnd() * 0.15;
        maskPetal(c, gu, gv, len, wid, ang);
      }
    }
    var loose = Math.round(8 + (rough / 100) * 14);
    var minDim = Math.min(mw, mh);
    for (var l = 0; l < loose; l++) {
      var lv = rnd() * mh;
      var lu = hold + rnd() * base * 1.2;
      if (lu > mw - 8) continue;
      var llen = Math.min(mw - lu, minDim * (0.02 + rnd() * 0.05));
      c.globalAlpha = 0.35 + rnd() * 0.45;
      maskPetal(c, lu, lv, llen, llen * 0.45, (rnd() - 0.5) * 2.2);
    }
    c.globalAlpha = 1;
  }

  // 星芒：外侧柔化擦除 + 大小不一的四角星芒与细碎星点
  function drawMaskStar(c, mw, mh, base, rough, rnd) {
    var hold = base * 0.42;
    var far = Math.min(mw * 1.05, base * 1.4);
    maskSoftBase(c, mw, mh, hold, far);
    var count = Math.round(10 + (rough / 100) * 16);
    var minDim = Math.min(mw, mh);
    for (var i = 0; i < count; i++) {
      var tv = (i + 0.5) / count + (rnd() - 0.5) * 0.08;
      var sv = Math.max(0, Math.min(mh, tv * mh));
      var depth = Math.pow(rnd(), 1.3) * base * 0.95;
      var sx = hold * 0.6 + depth;
      if (sx > mw * 0.95) continue;
      var longR = Math.max(2, minDim * (0.025 + Math.pow(rnd(), 1.7) * 0.13) * (1 - depth / (base * 1.5)));
      var glow = c.createRadialGradient(sx, sv, 0, sx, sv, longR * 1.8);
      glow.addColorStop(0, 'rgba(0,0,0,.35)');
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = glow;
      c.beginPath();
      c.arc(sx, sv, longR * 1.8, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#ffffff';
      c.globalAlpha = 0.75 + rnd() * 0.25;
      maskStar4(c, sx, sv, longR, longR * (0.22 + rnd() * 0.12), rnd() < 0.25 ? Math.PI / 4 : 0);
    }
    var dust = Math.round(40 + (rough / 100) * 60);
    for (var d = 0; d < dust; d++) {
      var dv = rnd() * mh;
      var du = hold * 0.5 + rnd() * (far - hold * 0.5);
      if (du > mw * 0.98) continue;
      c.globalAlpha = 0.35 + rnd() * 0.55;
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.arc(du, dv, Math.max(0.6, minDim * (0.002 + Math.pow(rnd(), 2.2) * 0.015)), 0, Math.PI * 2);
      c.fill();
    }
    c.globalAlpha = 1;
  }

  // 云雾柔边：外侧实心带 + 柔和渐变擦除 + 云团状不规则过渡
  function drawMaskCloud(c, mw, mh, base, feather, rough, rnd) {
    var soft = 0.18 + (feather / 100) * 0.55;
    var hold = base * 0.32;
    var far = Math.min(mw * 1.18, base + mw * (0.18 + soft * 0.6));
    maskSoftBase(c, mw, mh, hold, far);
    var puffs = Math.round(10 + (rough / 100) * 18);
    for (var i = 0; i < puffs; i++) {
      var pv = rnd() * mh;
      var pu = hold + base * (0.2 + rnd() * 0.85);
      var pr = mw * soft * (0.35 + rnd() * 0.55);
      var pg = c.createRadialGradient(pu, pv, 0, pu, pv, pr);
      var a = 0.25 + rnd() * 0.55;
      pg.addColorStop(0, 'rgba(0,0,0,' + a.toFixed(2) + ')');
      pg.addColorStop(0.55, 'rgba(0,0,0,' + (a * 0.5).toFixed(2) + ')');
      pg.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = pg;
      c.beginPath();
      c.arc(pu, pv, pr, 0, Math.PI * 2);
      c.fill();
    }
    c.globalCompositeOperation = 'source-over';
    var gaps = Math.round(4 + (rough / 100) * 8);
    for (var j = 0; j < gaps; j++) {
      var gv = rnd() * mh;
      var gr = mw * (0.06 + rnd() * 0.16) * (0.6 + (rough / 100) * 0.7);
      var gu = hold + base * (0.35 + rnd() * 0.4) + mw * soft * 0.25;
      if (gu - gr < hold * 1.2) gu = hold * 1.2 + gr;
      if (gu + gr > mw) continue;
      var gg = c.createRadialGradient(gu, gv, 0, gu, gv, gr);
      gg.addColorStop(0, 'rgba(255,255,255,.55)');
      gg.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = gg;
      c.beginPath();
      c.arc(gu, gv, gr, 0, Math.PI * 2);
      c.fill();
    }
    c.globalCompositeOperation = 'destination-out';
    c.fillStyle = '#ffffff';
    var wisps = Math.round(5 + (rough / 100) * 8);
    for (var k = 0; k < wisps; k++) {
      var wv = rnd() * mh;
      var wu = hold + base * (0.1 + rnd() * 0.55);
      var wr = mw * soft * (0.4 + rnd() * 0.7);
      var wg = c.createRadialGradient(wu, wv, 0, wu, wv, wr);
      wg.addColorStop(0, 'rgba(0,0,0,.45)');
      wg.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = wg;
      c.beginPath();
      c.arc(wu, wv, wr, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = '#ffffff';
    c.globalAlpha = 1;
  }

  // 浓雾渐隐：宽大柔和的雾化过渡，边缘起伏更平缓
  function drawMaskFog(c, mw, mh, base, feather, rough, rnd) {
    var soft = 0.22 + (feather / 100) * 0.5;
    var hold = base * 0.38;
    var far = Math.min(mw * 1.08, base + mw * (0.2 + soft * 0.55));
    maskSoftBase(c, mw, mh, hold, far);
    var puffs = Math.round(8 + (rough / 100) * 12);
    for (var i = 0; i < puffs; i++) {
      var pv = rnd() * mh;
      var pu = hold + base * (0.2 + rnd() * 0.55);
      var pr = mw * soft * (0.55 + rnd() * 0.65);
      var pg = c.createRadialGradient(pu, pv, 0, pu, pv, pr);
      var a = 0.12 + rnd() * 0.22;
      pg.addColorStop(0, 'rgba(0,0,0,' + a.toFixed(2) + ')');
      pg.addColorStop(0.6, 'rgba(0,0,0,' + (a * 0.45).toFixed(2) + ')');
      pg.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = pg;
      c.beginPath();
      c.arc(pu, pv, pr, 0, Math.PI * 2);
      c.fill();
    }
    var wisps = Math.round(4 + (rough / 100) * 6);
    for (var k = 0; k < wisps; k++) {
      var wv = rnd() * mh;
      var wu = hold + base * (0.15 + rnd() * 0.5);
      var wr = mw * soft * (0.25 + rnd() * 0.35);
      var wg = c.createRadialGradient(wu, wv, 0, wu, wv, wr);
      wg.addColorStop(0, 'rgba(0,0,0,.16)');
      wg.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = wg;
      c.beginPath();
      c.arc(wu, wv, wr, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = '#ffffff';
    c.globalAlpha = 1;
  }

  // 烟雾消散：柔和底雾 + 多段错位烟团组成的卷曲烟雾
  function drawMaskSmoke(c, mw, mh, base, feather, rough, rnd) {
    var soft = 0.16 + (feather / 100) * 0.42;
    var hold = base * 0.24;
    var far = Math.min(mw * 1.08, base + mw * (0.16 + soft * 0.6));
    maskSoftBase(c, mw, mh, hold, far);
    var tendrils = Math.round(5 + (rough / 100) * 8);
    for (var i = 0; i < tendrils; i++) {
      var tv = mh * ((i + 0.5) / tendrils) + (rnd() - 0.5) * mh * 0.1;
      var tu = hold + base * (0.15 + rnd() * 0.45);
      var tr = mw * soft * (0.35 + rnd() * 0.45);
      var segs = 6;
      for (var k = 0; k < segs; k++) {
        var st = k / (segs - 1);
        var sx = tu + base * 0.55 * st;
        var sy = tv + Math.sin(st * Math.PI * 2.2 + i) * mh * 0.07;
        var sr = Math.max(2, tr * (0.45 + 0.75 * Math.sin(st * Math.PI)));
        var sg = c.createRadialGradient(sx, sy, 0, sx, sy, sr);
        var sa = Math.min(0.75, (0.25 + 0.25 * Math.sin(st * Math.PI)) * (0.6 + (rough / 100) * 0.5));
        sg.addColorStop(0, 'rgba(0,0,0,' + sa.toFixed(2) + ')');
        sg.addColorStop(0.55, 'rgba(0,0,0,' + Math.min(0.4, sa * 0.5).toFixed(2) + ')');
        sg.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = sg;
        c.beginPath();
        c.arc(sx, sy, sr, 0, Math.PI * 2);
        c.fill();
      }
    }
    c.globalCompositeOperation = 'source-over';
    var holes = Math.round(3 + (rough / 100) * 5);
    for (var h = 0; h < holes; h++) {
      var hv = rnd() * mh;
      var hr = mw * soft * (0.2 + rnd() * 0.35);
      var hu = hold + base * (0.6 + rnd() * 0.5) + mw * 0.06;
      if (hu - hr < hold * 1.2) hu = hold * 1.2 + hr;
      if (hu + hr > mw) continue;
      var hg = c.createRadialGradient(hu, hv, 0, hu, hv, hr);
      hg.addColorStop(0, 'rgba(255,255,255,.3)');
      hg.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = hg;
      c.beginPath();
      c.arc(hu, hv, hr, 0, Math.PI * 2);
      c.fill();
    }
    c.globalCompositeOperation = 'destination-out';
    c.fillStyle = '#ffffff';
    c.globalAlpha = 1;
  }

  // 网点溶解：外侧实心后由大到小的半调网点过渡
  function drawMaskHalftone(c, mw, mh, base, rough, rnd) {
    var hold = base * 0.52;
    c.fillRect(0, 0, hold, mh);
    var cell = Math.max(4, Math.min(mw, mh) / (14 + (rough / 100) * 8));
    var cols = Math.ceil((mw - hold) / cell);
    var rows = Math.ceil(mh / cell);
    var phase = rnd() * Math.PI * 2;
    for (var r = 0; r < rows; r++) {
      for (var col = 0; col < cols; col++) {
        var cx = hold + (col + 0.5) * cell;
        var cy = (r + 0.5) * cell + (col % 2 ? cell * 0.5 : 0);
        if (cx > mw || cy > mh + cell) continue;
        var dist = col / Math.max(1, cols - 1);
        var wave = 0.14 * Math.sin((r / Math.max(1, rows - 1)) * Math.PI * 2 * 1.6 + phase);
        var k = 1 - dist * 1.28 - wave;
        if (k <= 0.08) continue;
        if (rnd() < 0.1 && k < 0.75) continue;
        var rad = cell * 0.48 * Math.pow(Math.min(1, k), 0.75);
        if (rad < 0.5) continue;
        c.beginPath();
        c.arc(cx, Math.min(mh, cy), rad, 0, Math.PI * 2);
        c.fill();
      }
    }
    c.globalAlpha = 0.6;
    for (var i = 0; i < 30; i++) {
      var du = hold + rnd() * (mw - hold) * 0.8;
      if (du > mw) continue;
      c.beginPath();
      c.arc(du, rnd() * mh, Math.max(0.4, cell * 0.12), 0, Math.PI * 2);
      c.fill();
    }
    c.globalAlpha = 1;
  }

  // 像素溶解：外侧实心后由方块随机缺失形成的像素级溶解
  function drawMaskPixel(c, mw, mh, base, rough, rnd) {
    var hold = base * 0.52;
    c.fillRect(0, 0, hold, mh);
    var cell = Math.max(5, Math.min(mw, mh) / (15 + (rough / 100) * 8));
    var cols = Math.ceil((mw - hold) / cell);
    var rows = Math.ceil(mh / cell);
    var phase = rnd() * Math.PI * 2;
    for (var r = 0; r < rows; r++) {
      for (var col = 0; col < cols; col++) {
        var dist = col / Math.max(1, cols - 1);
        var wave = 0.16 * Math.sin((r / Math.max(1, rows - 1)) * Math.PI * 2 * 1.3 + phase);
        var keepP = 1 - dist * 1.35 - wave;
        if (keepP <= 0.05) continue;
        if (rnd() > Math.min(1, keepP * 1.35)) continue;
        var pad = cell * (rnd() < 0.25 ? 0.08 : 0.16);
        c.fillRect(hold + col * cell + pad, r * cell + pad, cell - pad * 2, cell - pad * 2);
      }
    }
    c.globalAlpha = 1;
  }

  // 生成局部蒙版画布：x 方向为擦除深度（0 = 外侧边），y 方向为沿边方向；白色保留、透明擦除
  function buildImageMaskCanvas(cfg, mw, mh) {
    mw = Math.max(8, Math.round(mw));
    mh = Math.max(8, Math.round(mh));
    var strokeKey = (cfg.strokes || []).map(function (st) {
      return (st.mode === 'keep' ? 'k' : 'e') + Math.round(st.x * 1000) + ',' +
        Math.round(st.y * 1000) + ',' + Math.round(st.r * 1000);
    }).join(';');
    var key = [cfg.preset, cfg.edge, Math.round(cfg.size), Math.round(cfg.offset),
      Math.round(cfg.feather), Math.round(cfg.rough), Math.round(cfg.seed),
      cfg.invert ? 1 : 0, strokeKey, mw, mh].join('|');
    if (Object.prototype.hasOwnProperty.call(imageMaskCache, key)) return imageMaskCache[key];
    var cv = makeCanvas(mw, mh);
    var c = cv.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, mw, mh);
    c.fillStyle = '#ffffff';
    c.strokeStyle = '#ffffff';
    c.fillRect(0, 0, mw, mh);
    c.globalCompositeOperation = 'destination-out';
    var rnd = seededRand(Math.round((Number(cfg.seed) || 7) * 2654435761 + 97));
    var size = Math.max(0, Math.min(100, Number(cfg.size) || 0));
    var off = Math.max(-50, Math.min(50, Number(cfg.offset) || 0));
    var feather = Math.max(0, Math.min(100, Number(cfg.feather) || 0));
    var rough = Math.max(0, Math.min(100, Number(cfg.rough) || 0));
    var base = mw * (size / 100) * 0.966 + mw * (off / 100) * 0.45;
    var noErase = base < 0.5;
    base = Math.max(0, Math.min(mw * 0.96, base));
    if (!noErase) {
      if (cfg.preset === 'brush') drawMaskBrush(c, mw, mh, base, rough, rnd);
      else if (cfg.preset === 'spray') drawMaskSpray(c, mw, mh, base, rough, rnd);
      else if (cfg.preset === 'ink') drawMaskInk(c, mw, mh, base, rough, rnd);
      else if (cfg.preset === 'inkbleed') drawMaskInkBleed(c, mw, mh, base, feather, rough, rnd);
      else if (cfg.preset === 'drip') drawMaskDrip(c, mw, mh, base, rough, rnd);
      else if (cfg.preset === 'torn') drawMaskTorn(c, mw, mh, base, rough, rnd);
      else if (cfg.preset === 'deckle') drawMaskDeckle(c, mw, mh, base, rough, rnd);
      else if (cfg.preset === 'diagonal') drawMaskDiagonal(c, mw, mh, base, rough, rnd);
      else if (cfg.preset === 'wave') drawMaskWave(c, mw, mh, base, rough, rnd);
      else if (cfg.preset === 'foam') drawMaskFoam(c, mw, mh, base, rough, rnd);
      else if (cfg.preset === 'sword') drawMaskSword(c, mw, mh, base, rough, rnd);
      else if (cfg.preset === 'flame') drawMaskFlame(c, mw, mh, base, rough, rnd);
      else if (cfg.preset === 'feather') drawMaskFeather(c, mw, mh, base, rough, rnd);
      else if (cfg.preset === 'petal') drawMaskPetal(c, mw, mh, base, rough, rnd);
      else if (cfg.preset === 'star') drawMaskStar(c, mw, mh, base, rough, rnd);
      else if (cfg.preset === 'cloud') drawMaskCloud(c, mw, mh, base, feather, rough, rnd);
      else if (cfg.preset === 'fog') drawMaskFog(c, mw, mh, base, feather, rough, rnd);
      else if (cfg.preset === 'smoke') drawMaskSmoke(c, mw, mh, base, feather, rough, rnd);
      else if (cfg.preset === 'halftone') drawMaskHalftone(c, mw, mh, base, rough, rnd);
      else if (cfg.preset === 'pixel') drawMaskPixel(c, mw, mh, base, rough, rnd);
    }
    // 局部补刷 / 恢复画笔：坐标为相对可见区归一化坐标
    if (cfg.strokes && cfg.strokes.length) {
      var minDim = Math.min(mw, mh);
      for (var si = 0; si < cfg.strokes.length; si++) {
        var st = cfg.strokes[si];
        c.globalCompositeOperation = st.mode === 'keep' ? 'source-over' : 'destination-out';
        var sx = st.x * mw;
        var sy = st.y * mh;
        var sr = Math.max(1, st.r * minDim);
        var sg = c.createRadialGradient(sx, sy, sr * 0.2, sx, sy, sr);
        sg.addColorStop(0, 'rgba(255,255,255,1)');
        sg.addColorStop(0.68, 'rgba(255,255,255,.92)');
        sg.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = sg;
        c.beginPath();
        c.arc(sx, sy, sr, 0, Math.PI * 2);
        c.fill();
      }
      c.fillStyle = '#ffffff';
    }
    // 反转蒙版：保留与擦除互换
    if (cfg.invert) {
      c.globalCompositeOperation = 'xor';
      c.fillStyle = '#ffffff';
      c.fillRect(0, 0, mw, mh);
    }
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 1;
    if (feather > 0 && cfg.preset !== 'cloud' && cfg.preset !== 'fog' &&
      cfg.preset !== 'smoke' && cfg.preset !== 'inkbleed') {
      var br = (feather / 100) * Math.min(mw, mh) * 0.04;
      if (br > 0.35) cv = maskBlurEdges(cv, br);
    }
    imageMaskCache[key] = cv;
    imageMaskKeys.push(key);
    while (imageMaskKeys.length > 40) {
      var oldKey = imageMaskKeys.shift();
      if (oldKey !== key) delete imageMaskCache[oldKey];
    }
    return cv;
  }

  function applyImageMask(tc, L, r) {
    if (!r || !imageMaskOn(L)) return;
    var cfg = imageMaskCfg(L);
    var horizontal = cfg.edge === 'left' || cfg.edge === 'right';
    var mask = buildImageMaskCanvas(cfg, horizontal ? r.w : r.h, horizontal ? r.h : r.w);
    tc.save();
    tc.globalCompositeOperation = 'destination-in';
    tc.imageSmoothingEnabled = true;
    if (cfg.edge === 'left') {
      tc.drawImage(mask, r.x, r.y, r.w, r.h);
    } else if (cfg.edge === 'right') {
      tc.translate(r.x + r.w, r.y);
      tc.scale(-1, 1);
      tc.drawImage(mask, 0, 0, r.w, r.h);
    } else if (cfg.edge === 'top') {
      tc.transform(0, 1, 1, 0, r.x, r.y);
      tc.drawImage(mask, 0, 0, r.h, r.w);
    } else {
      tc.transform(0, -1, 1, 0, r.x, r.y + r.h);
      tc.drawImage(mask, 0, 0, r.h, r.w);
    }
    tc.restore();
  }

  // 属性面板用的小样：深色底上的暖色示意图片，按预设擦出透明
  R.drawImageMaskSample = function (canvas, preset, edge) {
    if (!canvas) return;
    canvas.width = 160;
    canvas.height = 100;
    var c = canvas.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, 160, 100);
    c.fillStyle = '#101722';
    c.fillRect(0, 0, 160, 100);
    // 透明区域的棋盘格提示
    for (var yy = 0; yy < 100; yy += 10) {
      for (var xx = 0; xx < 160; xx += 10) {
        if (((xx / 10) + (yy / 10)) % 2 === 0) {
          c.fillStyle = 'rgba(255,255,255,.045)';
          c.fillRect(xx, yy, 10, 10);
        }
      }
    }
    var t = makeCanvas(160, 100);
    var tc = t.getContext('2d');
    tc.setTransform(1, 0, 0, 1, 0, 0);
    tc.clearRect(0, 0, 160, 100);
    var g = tc.createLinearGradient(8, 8, 152, 92);
    g.addColorStop(0, '#d98b4a');
    g.addColorStop(0.55, '#e6c07a');
    g.addColorStop(1, '#3b6a8c');
    tc.fillStyle = g;
    tc.fillRect(8, 8, 144, 84);
    tc.fillStyle = 'rgba(255,255,255,.22)';
    tc.beginPath();
    tc.arc(112, 36, 18, 0, Math.PI * 2);
    tc.fill();
    tc.fillStyle = 'rgba(30,40,60,.28)';
    tc.beginPath();
    tc.moveTo(8, 92);
    tc.lineTo(56, 48);
    tc.lineTo(98, 78);
    tc.lineTo(128, 58);
    tc.lineTo(152, 78);
    tc.lineTo(152, 92);
    tc.closePath();
    tc.fill();
    if (preset && preset !== 'none') {
      var cfg = { preset: preset, edge: edge || 'left', size: 46, offset: 0, feather: 30, rough: 55, seed: 12 };
      var mask = buildImageMaskCanvas(cfg, 144, 84);
      tc.globalCompositeOperation = 'destination-in';
      tc.drawImage(mask, 8, 8, 144, 84);
    }
    c.drawImage(t, 0, 0);
  };

  function drawImageLayer(ctx, L, doc) {
    var rec = M.imgOf(L.srcId);
    if (!rec) return;

    var filter = buildFilter(L);
    var grain = Math.max(0, Math.min(100, Number(L.grain) || 0));
    var vig = Math.max(0, Math.min(100, Number(L.vignette) || 0));
    var fading = L.fade && L.fade.edge !== 'none' && L.fade.size > 0;
    var maskOn = imageMaskOn(L);
    var vis = (fading || maskOn) ? visibleRect(L, doc) : null;
    var needFade = fading && !!vis;
    var needMask = maskOn && !!vis;

    if (!filter && !grain && !vig && !needFade && !needMask) {
      ctx.save();
      paintImage(ctx, L, rec);
      ctx.restore();
      return;
    }

    var t = tmpCanvas(doc.w, doc.h);
    var tc = t.getContext('2d');
    tc.setTransform(1, 0, 0, 1, 0, 0);
    tc.clearRect(0, 0, doc.w, doc.h);
    tc.save();
    if (filter) tc.filter = filter;
    paintImage(tc, L, rec);
    tc.restore();

    if (needMask) applyImageMask(tc, L, vis);
    if (needFade) {
      tc.save();
      tc.globalCompositeOperation = 'destination-in';
      tc.fillStyle = fadeGradientFor(tc, L, vis);
      tc.fillRect(0, 0, doc.w, doc.h);
      tc.restore();
    }
    if (grain > 0) {
      tc.save();
      tc.globalCompositeOperation = 'source-atop';
      tc.globalAlpha = Math.min(0.85, (grain / 100) * 0.6);
      var pat = tc.createPattern(getGrainCanvas(), 'repeat');
      if (pat) {
        tc.fillStyle = pat;
        tc.fillRect(0, 0, doc.w, doc.h);
      }
      tc.restore();
    }
    if (vig > 0) {
      var vr = visibleRect(L, doc) || R.layerBBox(L) || { x: 0, y: 0, w: doc.w, h: doc.h };
      var vcx = vr.x + vr.w / 2;
      var vcy = vr.y + vr.h / 2;
      var vrOut = Math.max(1, Math.hypot(vr.w, vr.h) / 2);
      var vg = tc.createRadialGradient(vcx, vcy, vrOut * 0.42, vcx, vcy, vrOut);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, 'rgba(0,0,0,' + (vig / 100 * 0.85).toFixed(3) + ')');
      tc.save();
      tc.globalCompositeOperation = 'source-atop';
      tc.fillStyle = vg;
      tc.fillRect(0, 0, doc.w, doc.h);
      tc.restore();
    }
    ctx.drawImage(t, 0, 0);
  }

  /* ---------- 扩图（outpaint）：把图片未覆盖的区域按边缘内容延展补齐 ----------
     流程：① 逐行 / 逐列取边缘 4px 条带拉伸填满空白（智能延展）
           ② 或以内容边界为轴镜像复制（镜像延展）
           ③ 边缘钳制补边后整体模糊，避免模糊后四周发暗
           ④ 叠加轻微颗粒消除色带，最后把内容区重新贴回保持清晰
     旋转后的不规则边缘同样适用，因为边界是逐像素扫描出来的。 */
  function paintRaw(c, L, rec) {
    var w = rec.w * L.sx;
    var h = rec.h * L.sy;
    c.translate(L.x, L.y);
    c.rotate(((L.rot || 0) * Math.PI) / 180);
    c.scale(L.flipX ? -1 : 1, L.flipY ? -1 : 1);
    c.drawImage(rec.el, -w / 2, -h / 2, w, h);
  }

  function copyCanvas(src) {
    var out = makeCanvas(src.width, src.height);
    out.getContext('2d').drawImage(src, 0, 0);
    return out;
  }

  // 每行 / 每列的不透明边界，-1 表示该行（列）没有内容
  function edgeScan(cv) {
    var W = cv.width;
    var H = cv.height;
    var d = cv.getContext('2d').getImageData(0, 0, W, H).data;
    var minX = new Int32Array(H);
    var maxX = new Int32Array(H);
    var minY = new Int32Array(W);
    var maxY = new Int32Array(W);
    var x, y, row;
    for (y = 0; y < H; y++) { minX[y] = -1; maxX[y] = -1; }
    for (x = 0; x < W; x++) { minY[x] = -1; maxY[x] = -1; }
    for (y = 0; y < H; y++) {
      row = y * W;
      for (x = 0; x < W; x++) {
        if (d[(row + x) * 4 + 3] > 8) {
          if (minX[y] < 0) minX[y] = x;
          maxX[y] = x;
          if (minY[x] < 0) minY[x] = y;
          maxY[x] = y;
        }
      }
    }
    return { minX: minX, maxX: maxX, minY: minY, maxY: maxY };
  }

  function smearX(ctx, cv, e) {
    var W = cv.width;
    var H = cv.height;
    var src = copyCanvas(cv);
    var SW = 4;
    var y, lx, rx, sw;
    // 远处的像素必须取最近邻：双线性/高质量插值在超长拉伸时会采样到源外，令 alpha 逐渐变透明
    var smooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    for (y = 0; y < H; y++) {
      lx = e.minX[y];
      if (lx < 0) continue;
      rx = e.maxX[y];
      sw = Math.min(SW, rx - lx + 1);
      if (lx > 0) ctx.drawImage(src, lx, y, sw, 1, 0, y, lx, 1);
      if (rx < W - 1) ctx.drawImage(src, rx - sw + 1, y, sw, 1, rx + 1, y, W - 1 - rx, 1);
    }
    ctx.imageSmoothingEnabled = smooth;
  }

  function smearY(ctx, cv, e) {
    var W = cv.width;
    var H = cv.height;
    var src = copyCanvas(cv);
    var SW = 4;
    var x, ty, by, sw;
    var smooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    for (x = 0; x < W; x++) {
      ty = e.minY[x];
      if (ty < 0) continue;
      by = e.maxY[x];
      sw = Math.min(SW, by - ty + 1);
      if (ty > 0) ctx.drawImage(src, x, ty, 1, sw, x, 0, 1, ty);
      if (by < H - 1) ctx.drawImage(src, x, by - sw + 1, 1, sw, x, by + 1, 1, H - 1 - by);
    }
    ctx.imageSmoothingEnabled = smooth;
  }

  // 内容整体外接框（x2 < 0 表示画布内没有内容）
  function contentBBox(e, W, H) {
    var x1 = W, x2 = -1, y1 = H, y2 = -1, i;
    for (i = 0; i < H; i++) {
      if (e.minX[i] < 0) continue;
      if (i < y1) y1 = i;
      if (i > y2) y2 = i;
      if (e.minX[i] < x1) x1 = e.minX[i];
      if (e.maxX[i] > x2) x2 = e.maxX[i];
    }
    if (x2 < 0) return null;
    return { x1: x1, x2: x2, y1: y1, y2: y2 };
  }

  function mirrorExtend(ctx, content, W, H) {
    var bb = contentBBox(edgeScan(content), W, H);
    if (!bb) return;
    var x1 = bb.x1, x2 = bb.x2, y1 = bb.y1, y2 = bb.y2;
    var bw = x2 - x1 + 1;
    var bh = y2 - y1 + 1;
    var k;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    ctx.clip();
    // 镜像轴在内容边界外 0.5px：向右第 k 块的平移量 = 2*x2+1 + bw*k（左侧同理取反）
    for (k = 0; k < 6; k++) {
      ctx.save();
      ctx.translate(2 * x2 + 1 + bw * k, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(content, 0, 0);
      ctx.restore();
      ctx.save();
      ctx.translate(2 * x1 - 1 - bw * k, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(content, 0, 0);
      ctx.restore();
    }
    var snap = copyCanvas(ctx.canvas);
    for (k = 0; k < 6; k++) {
      ctx.save();
      ctx.translate(0, 2 * y2 + 1 + bh * k);
      ctx.scale(1, -1);
      ctx.drawImage(snap, 0, 0);
      ctx.restore();
      ctx.save();
      ctx.translate(0, 2 * y1 - 1 - bh * k);
      ctx.scale(1, -1);
      ctx.drawImage(snap, 0, 0);
      ctx.restore();
    }
    ctx.restore();
  }

  /* 取色渐变：逐行 / 逐列取内容边缘的像素色，向画布外侧做线性渐变。
     接缝处的颜色和边缘像素完全一致，所以既没有条纹也没有重复图案；
     远端轻微压暗，避免看成一整块平涂。适合纯色、渐变、雾化、光照过渡的背景。 */
  function colorExtend(ctx, content, W, H) {
    var e = edgeScan(content);
    var d = content.getContext('2d').getImageData(0, 0, W, H).data;
    var i, lx, rx, ty, by, off, g;
    for (i = 0; i < H; i++) {
      lx = e.minX[i];
      rx = e.maxX[i];
      if (lx < 0) continue;
      if (lx > 0) {
        off = (i * W + lx) * 4;
        g = ctx.createLinearGradient(lx, 0, 0, 0);
        g.addColorStop(0, 'rgba(' + d[off] + ',' + d[off + 1] + ',' + d[off + 2] + ',1)');
        g.addColorStop(1, 'rgba(' + Math.round(d[off] * 0.8) + ',' + Math.round(d[off + 1] * 0.8) + ',' + Math.round(d[off + 2] * 0.8) + ',1)');
        ctx.fillStyle = g;
        ctx.fillRect(0, i, lx, 1);
      }
      if (rx < W - 1) {
        off = (i * W + rx) * 4;
        g = ctx.createLinearGradient(rx, 0, W - 1, 0);
        g.addColorStop(0, 'rgba(' + d[off] + ',' + d[off + 1] + ',' + d[off + 2] + ',1)');
        g.addColorStop(1, 'rgba(' + Math.round(d[off] * 0.8) + ',' + Math.round(d[off + 1] * 0.8) + ',' + Math.round(d[off + 2] * 0.8) + ',1)');
        ctx.fillStyle = g;
        ctx.fillRect(rx + 1, i, W - 1 - rx, 1);
      }
    }
    // 上下空缺按列补（横向已填满的列不再重复处理）
    for (i = 0; i < W; i++) {
      ty = e.minY[i];
      by = e.maxY[i];
      if (ty < 0) continue;
      if (ty > 0) {
        off = (ty * W + i) * 4;
        g = ctx.createLinearGradient(0, ty, 0, 0);
        g.addColorStop(0, 'rgba(' + d[off] + ',' + d[off + 1] + ',' + d[off + 2] + ',1)');
        g.addColorStop(1, 'rgba(' + Math.round(d[off] * 0.8) + ',' + Math.round(d[off + 1] * 0.8) + ',' + Math.round(d[off + 2] * 0.8) + ',1)');
        ctx.fillStyle = g;
        ctx.fillRect(i, 0, 1, ty);
      }
      if (by < H - 1) {
        off = (by * W + i) * 4;
        g = ctx.createLinearGradient(0, by, 0, H - 1);
        g.addColorStop(0, 'rgba(' + d[off] + ',' + d[off + 1] + ',' + d[off + 2] + ',1)');
        g.addColorStop(1, 'rgba(' + Math.round(d[off] * 0.8) + ',' + Math.round(d[off + 1] * 0.8) + ',' + Math.round(d[off + 2] * 0.8) + ',1)');
        ctx.fillStyle = g;
        ctx.fillRect(i, by + 1, 1, H - 1 - by);
      }
    }
  }

  var noiseTileCache = null;
  function noiseTile() {
    if (noiseTileCache) return noiseTileCache;
    var size = 64;
    var c = makeCanvas(size, size);
    var ctx = c.getContext('2d');
    var img = ctx.createImageData(size, size);
    var d = img.data;
    for (var i = 0; i < d.length; i += 4) {
      var v = Math.round(128 + (Math.random() * 2 - 1) * 90);
      d[i] = v;
      d[i + 1] = v;
      d[i + 2] = v;
      d[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    noiseTileCache = c;
    return c;
  }


  R.outpaint = function (L, rec, doc, opt) {
    opt = opt || {};
    var W = Math.max(1, Math.round(doc.w));
    var H = Math.max(1, Math.round(doc.h));
    var blurPx = num(opt.blur, 0, 80, 14);
    var grain = num(opt.grain, 0, 30, 4);

    var content = makeCanvas(W, H);
    var cc = content.getContext('2d');
    cc.imageSmoothingQuality = 'high';
    cc.save();
    paintRaw(cc, L, rec);
    cc.restore();

    var base = makeCanvas(W, H);
    var bx = base.getContext('2d');
    bx.imageSmoothingQuality = 'high';
    bx.drawImage(content, 0, 0);

    if (opt.mode === 'mirror') {
      mirrorExtend(bx, content, W, H);
    } else if (opt.mode === 'color') {
      colorExtend(bx, content, W, H);
      // 四角这类两个方向都空的区域交给取边拉伸兜底
      smearX(bx, base, edgeScan(base));
      smearY(bx, base, edgeScan(base));
    } else {
      smearX(bx, base, edgeScan(base));
      smearY(bx, base, edgeScan(base));
    }

    var soft = makeCanvas(W, H);
    var sc = soft.getContext('2d');
    if (blurPx >= 0.5) {
      // 补边宽度要大于模糊的溢出差（约 3 倍半径），否则边缘会被"外部透明"带暗
      var P = Math.ceil(blurPx * 3) + 8;
      var pad = makeCanvas(W + P * 2, H + P * 2);
      var pc = pad.getContext('2d');
      pc.imageSmoothingEnabled = false;
      pc.drawImage(base, P, P);
      pc.drawImage(base, 0, 0, W, 1, P, 0, W, P);
      pc.drawImage(base, 0, H - 1, W, 1, P, P + H, W, P);
      pc.drawImage(base, 0, 0, 1, H, 0, P, P, H);
      pc.drawImage(base, W - 1, 0, 1, H, P + W, P, P, H);
      pc.drawImage(base, 0, 0, 1, 1, 0, 0, P, P);
      pc.drawImage(base, W - 1, 0, 1, 1, P + W, 0, P, P);
      pc.drawImage(base, 0, H - 1, 1, 1, 0, P + H, P, P);
      pc.drawImage(base, W - 1, H - 1, 1, 1, P + W, P + H, P, P);
      sc.filter = 'blur(' + blurPx + 'px)';
      sc.drawImage(pad, -P, -P);
      sc.filter = 'none';
    } else {
      sc.drawImage(base, 0, 0);
    }

    var out = makeCanvas(W, H);
    var oc = out.getContext('2d');
    oc.drawImage(base, 0, 0);   // 垫底：模糊层边缘即使略透也不会漏成空洞
    oc.drawImage(soft, 0, 0);
    if (grain > 0) {
      oc.save();
      oc.globalAlpha = grain / 100;
      oc.globalCompositeOperation = 'overlay';
      oc.fillStyle = oc.createPattern(noiseTile(), 'repeat');
      oc.fillRect(0, 0, W, H);
      oc.restore();
    }
    oc.drawImage(content, 0, 0);
    return out;
  };

  _.drawImageLayer = drawImageLayer;
})();
