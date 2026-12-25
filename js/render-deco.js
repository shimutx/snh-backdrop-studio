/* ===== SNH Backdrop Studio · 渲染引擎 · 装饰图层 ===== */
(function () {
  'use strict';

  var SNH = window.SNH;
  var M = SNH.model;
  var R = SNH.render;
  var _ = (SNH._r = SNH._r || {});
  var cssColor = _.cssColor;
  var seededRand = _.seededRand;

  /* ---------- 装饰图层：沿背景四周绘制边框纹样 ---------- */
  function decoDiamond(ctx, x, y, r, fill) {
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.lineTo(x + r, y);
    ctx.lineTo(x, y + r);
    ctx.lineTo(x - r, y);
    ctx.closePath();
    if (fill) ctx.fill(); else ctx.stroke();
  }

  function decoLeaf(ctx, x, y, ang, len, wid, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(len * 0.5, -wid, len, 0);
    ctx.quadraticCurveTo(len * 0.5, wid, 0, 0);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  }

  function decoRectPath(ctx, x, y, w, h, cut, radius) {
    ctx.beginPath();
    if (radius && radius > 0.5) {
      var r = Math.min(radius, w / 2, h / 2);
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    } else if (cut > 0.5) {
      ctx.moveTo(x + cut, y);
      ctx.lineTo(x + w - cut, y);
      ctx.lineTo(x + w, y + cut);
      ctx.lineTo(x + w, y + h - cut);
      ctx.lineTo(x + w - cut, y + h);
      ctx.lineTo(x + cut, y + h);
      ctx.lineTo(x, y + h - cut);
      ctx.lineTo(x, y + cut);
      ctx.closePath();
    } else {
      ctx.rect(x, y, w, h);
    }
  }

  // 卷草角饰：从角点向画布内侧舒展的卷草与叶饰
  function decoFlourishCorner(ctx, cx, cy, sx, sy, s, hex, hex2, lw, blur) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(sx, sy);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = hex;
    ctx.shadowBlur = blur;
    ctx.strokeStyle = hex;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(s, 0);
    ctx.bezierCurveTo(s * 0.66, 0, s * 0.42, s * 0.08, s * 0.3, s * 0.3);
    ctx.bezierCurveTo(s * 0.16, s * 0.54, s * 0.3, s * 0.74, s * 0.52, s * 0.64);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, s);
    ctx.bezierCurveTo(0, s * 0.66, s * 0.08, s * 0.42, s * 0.3, s * 0.3);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(s * 0.52, s * 0.64);
    ctx.bezierCurveTo(s * 0.7, s * 0.56, s * 0.76, s * 0.36, s * 0.62, s * 0.28);
    ctx.bezierCurveTo(s * 0.52, s * 0.22, s * 0.44, s * 0.32, s * 0.5, s * 0.4);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = hex2;
    ctx.lineWidth = Math.max(0.8, lw * 0.55);
    ctx.beginPath();
    ctx.arc(s * 0.38, s * 0.38, s * 0.075, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = hex2;
    decoDiamond(ctx, s * 0.14, s * 0.14, Math.max(1.6, s * 0.06), true);
    decoLeaf(ctx, s * 0.58, s * 0.08, -0.18, s * 0.34, s * 0.055, hex2);
    decoLeaf(ctx, s * 0.08, s * 0.58, Math.PI / 2 + 0.18, s * 0.34, s * 0.055, hex2);
    ctx.restore();
  }

  // 藤蔓花边：角部藤蔓与叶片，枝叶沿两条边向内延伸
  function decoVineCorner(ctx, cx, cy, sx, sy, s, hex, hex2, lw, blur) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(sx, sy);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = hex;
    ctx.shadowBlur = blur;
    ctx.strokeStyle = hex;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(s * 1.15, s * 0.12);
    ctx.bezierCurveTo(s * 0.72, s * 0.06, s * 0.4, s * 0.2, s * 0.28, s * 0.48);
    ctx.bezierCurveTo(s * 0.2, s * 0.68, s * 0.06, s * 0.8, s * 0.12, s * 1.12);
    ctx.stroke();
    ctx.lineWidth = Math.max(0.8, lw * 0.6);
    ctx.beginPath();
    ctx.moveTo(s * 0.56, s * 0.2);
    ctx.quadraticCurveTo(s * 0.78, s * 0.26, s * 0.84, s * 0.46);
    ctx.moveTo(s * 0.24, s * 0.56);
    ctx.quadraticCurveTo(s * 0.44, s * 0.76, s * 0.66, s * 0.82);
    ctx.stroke();
    ctx.shadowBlur = 0;
    decoLeaf(ctx, s * 0.16, s * 0.16, Math.PI * 0.25, s * 0.36, s * 0.075, hex);
    decoLeaf(ctx, s * 0.3, s * 0.22, -0.35, s * 0.3, s * 0.06, hex2);
    decoLeaf(ctx, s * 0.22, s * 0.32, 0.95, s * 0.3, s * 0.06, hex2);
    decoLeaf(ctx, s * 0.62, s * 0.1, -0.12, s * 0.32, s * 0.055, hex);
    decoLeaf(ctx, s * 0.7, s * 0.29, -0.75, s * 0.24, s * 0.05, hex2);
    decoLeaf(ctx, s * 0.1, s * 0.62, 1.68, s * 0.32, s * 0.055, hex);
    decoLeaf(ctx, s * 0.29, s * 0.7, 2.35, s * 0.24, s * 0.05, hex2);
    ctx.restore();
  }

  // 放射角饰：角部扇形弧线与放射细线
  function decoBurstCorner(ctx, cx, cy, sx, sy, s, hex, hex2, lw, blur) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(sx, sy);
    ctx.lineCap = 'round';
    ctx.shadowColor = hex;
    ctx.shadowBlur = blur;
    ctx.strokeStyle = hex;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.86, 0.1, Math.PI / 2 - 0.1);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = hex2;
    ctx.lineWidth = Math.max(0.8, lw * 0.62);
    var rays = 7;
    for (var i = 0; i < rays; i++) {
      var a = 0.16 + (i / (rays - 1)) * (Math.PI / 2 - 0.32);
      var r0 = s * (i % 2 === 0 ? 0.18 : 0.28);
      var r1 = s * (i % 2 === 0 ? 0.98 : 0.74);
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
      ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
      ctx.stroke();
    }
    ctx.fillStyle = hex;
    decoDiamond(ctx, s * 0.12, s * 0.12, Math.max(1.8, s * 0.065), true);
    ctx.restore();
  }

  // 中央宝石菱纹
  function decoGem(ctx, cx, cy, r, hex, hex2, lw, blur, flip) {
    ctx.save();
    ctx.translate(cx, cy);
    if (flip) ctx.scale(1, -1);
    ctx.shadowColor = hex;
    ctx.shadowBlur = blur;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = hex;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.85);
    ctx.lineTo(r * 0.52, 0);
    ctx.lineTo(0, r * 0.85);
    ctx.lineTo(-r * 0.52, 0);
    ctx.closePath();
    ctx.fillStyle = cssColor(hex2, 0.22);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = cssColor(hex2, 0.82);
    ctx.lineWidth = Math.max(0.8, lw * 0.5);
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.85);
    ctx.lineTo(0, r * 0.85);
    ctx.moveTo(-r * 0.52, 0);
    ctx.lineTo(r * 0.52, 0);
    ctx.stroke();
    ctx.strokeStyle = hex;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(-r * 0.72, 0);
    ctx.lineTo(-r * 1.5, 0);
    ctx.moveTo(r * 0.72, 0);
    ctx.lineTo(r * 1.5, 0);
    ctx.stroke();
    ctx.fillStyle = hex2;
    decoDiamond(ctx, -r * 1.72, 0, r * 0.14, true);
    decoDiamond(ctx, r * 1.72, 0, r * 0.14, true);
    ctx.restore();
  }

  // 回纹结角饰：交织圆环与斜向丝线
  function decoKnotCorner(ctx, cx, cy, sx, sy, s, hex, hex2, lw, blur) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(sx, sy);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = hex;
    ctx.shadowBlur = blur;
    ctx.strokeStyle = hex;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.arc(s * 0.34, s * 0.34, s * 0.26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(s * 0.64, s * 0.24, s * 0.2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(s * 0.24, s * 0.64, s * 0.2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = hex2;
    ctx.lineWidth = Math.max(0.8, lw * 0.55);
    ctx.beginPath();
    ctx.moveTo(s * 0.1, s * 0.1);
    ctx.lineTo(s * 0.88, s * 0.88);
    ctx.moveTo(s * 0.88, s * 0.1);
    ctx.lineTo(s * 0.1, s * 0.88);
    ctx.stroke();
    ctx.fillStyle = hex2;
    decoDiamond(ctx, s * 0.34, s * 0.34, Math.max(1.6, s * 0.07), true);
    ctx.restore();
  }

  // 沿边卷草花纹
  function decoEdgeScroll(ctx, ox, oy, ang, len, s, hex, hex2, lw) {
    ctx.save();
    ctx.translate(ox, oy);
    ctx.rotate(ang);
    var start = Math.max(s * 0.9, 34);
    var end = len - start;
    if (end > start + 8) {
      var step = Math.max(34, s * 0.95);
      var count = Math.max(1, Math.floor((end - start) / step));
      if (count * step > end - start) step = (end - start) / count;
      var gap = (end - start - count * step) / 2;
      ctx.lineCap = 'round';
      for (var i = 0; i < count; i++) {
        var x0 = start + gap + i * step;
        ctx.strokeStyle = hex;
        ctx.lineWidth = Math.max(0.8, lw * 0.75);
        ctx.beginPath();
        ctx.moveTo(x0, 0);
        ctx.bezierCurveTo(x0 + step * 0.28, -s * 0.24, x0 + step * 0.72, s * 0.24, x0 + step, 0);
        ctx.stroke();
        ctx.fillStyle = hex2;
        decoDiamond(ctx, x0 + step * 0.5, 0, Math.max(1.6, s * 0.065), true);
        decoLeaf(ctx, x0 + step * 0.26, 0, -Math.PI / 2 - 0.3, s * 0.24, s * 0.045, hex2);
        decoLeaf(ctx, x0 + step * 0.74, 0, Math.PI / 2 + 0.3, s * 0.24, s * 0.045, hex2);
      }
    }
    ctx.restore();
  }

  // 沿边回纹链
  function decoEdgeChain(ctx, ox, oy, ang, len, s, hex, hex2, lw) {
    ctx.save();
    ctx.translate(ox, oy);
    ctx.rotate(ang);
    var start = Math.max(s * 0.75, 24);
    var end = len - start;
    if (end > start + 6) {
      var step = Math.max(18, s * 0.58);
      var count = Math.max(1, Math.floor((end - start) / step));
      if (count * step > end - start) step = (end - start) / count;
      var gap = (end - start - count * step) / 2;
      ctx.lineCap = 'round';
      ctx.strokeStyle = hex;
      ctx.lineWidth = Math.max(0.8, lw * 0.72);
      for (var i = 0; i < count; i++) {
        var cx0 = start + gap + i * step + step * 0.5;
        ctx.beginPath();
        ctx.arc(cx0 - step * 0.18, 0, step * 0.3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx0 + step * 0.18, 0, step * 0.3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = hex2;
        decoDiamond(ctx, cx0, 0, Math.max(1.4, s * 0.055), true);
      }
    }
    ctx.restore();
  }

  // 丝带波浪边
  function decoRibbonBand(ctx, ox, oy, len, s, hex, hex2, lw, phase) {
    ctx.save();
    ctx.translate(ox, oy);
    ctx.lineCap = 'round';
    var amp = Math.max(2, s * 0.14);
    var period = Math.max(24, s * 0.78);
    var steps = Math.max(12, Math.round(len / 6));
    for (var ln = 0; ln < 2; ln++) {
      ctx.beginPath();
      for (var i = 0; i <= steps; i++) {
        var x = (len * i) / steps;
        var yy = Math.sin((x / period) * Math.PI * 2 + phase + (ln ? Math.PI : 0)) * amp;
        if (i === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
      }
      ctx.strokeStyle = ln ? cssColor(hex2, 0.85) : hex;
      ctx.lineWidth = Math.max(0.9, lw * (ln ? 0.5 : 0.78));
      ctx.stroke();
    }
    // 中间细珠点
    ctx.fillStyle = hex2;
    var dots = Math.max(3, Math.round(len / Math.max(26, s * 0.9)));
    for (var d = 1; d < dots; d++) {
      ctx.beginPath();
      ctx.arc((len * d) / dots, 0, Math.max(0.9, s * 0.035), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 流光金丝：发光波浪细线 + 星屑
  function decoGlowLine(ctx, ox, oy, len, s, hex, hex2, lw, blur, seed) {
    var rnd = seededRand(seed);
    var amp = Math.max(1.4, s * 0.075);
    var steps = Math.max(14, Math.round(len / 5));
    var pts = [];
    for (var i = 0; i <= steps; i++) {
      var x = ox + (len * i) / steps;
      var y = oy + Math.sin(i * 0.42 + seed * 0.7) * amp + (rnd() - 0.5) * amp * 0.7;
      pts.push([x, y]);
    }
    ctx.save();
    ctx.lineCap = 'round';
    var lg = ctx.createLinearGradient(ox, 0, ox + len, 0);
    lg.addColorStop(0, cssColor(hex, 0));
    lg.addColorStop(0.12, cssColor(hex, 0.55));
    lg.addColorStop(0.5, hex2 || hex);
    lg.addColorStop(0.88, cssColor(hex, 0.55));
    lg.addColorStop(1, cssColor(hex, 0));
    var trace = function () {
      ctx.beginPath();
      for (var p = 0; p < pts.length; p++) {
        if (p === 0) ctx.moveTo(pts[p][0], pts[p][1]); else ctx.lineTo(pts[p][0], pts[p][1]);
      }
    };
    // 外层柔光
    ctx.shadowColor = hex;
    ctx.shadowBlur = Math.max(6, blur + s * 0.18);
    trace();
    ctx.strokeStyle = lg;
    ctx.lineWidth = Math.max(1.2, lw * 0.85);
    ctx.stroke();
    ctx.stroke();
    // 亮核
    ctx.shadowBlur = 0;
    trace();
    ctx.strokeStyle = 'rgba(255,248,225,.8)';
    ctx.lineWidth = Math.max(0.7, lw * 0.22);
    ctx.stroke();
    // 星屑粒子
    var sparkN = Math.max(10, Math.round(len / 26));
    for (var k = 0; k < sparkN; k++) {
      var sx = ox + rnd() * len;
      var sy = oy + (rnd() - 0.5) * Math.max(5, s * 0.42);
      ctx.beginPath();
      ctx.arc(sx, sy, 0.5 + rnd() * Math.max(0.9, s * 0.045), 0, Math.PI * 2);
      ctx.fillStyle = cssColor(rnd() > 0.4 ? hex2 : hex, 0.22 + rnd() * 0.55);
      ctx.fill();
    }
    ctx.restore();
  }

  /* ---------- 装饰扩展纹样：植物 / 动物 / 天体 / 幻想 ---------- */
  function decoStarShape(ctx, cx, cy, R, points, inner, fill, stroke, lw) {
    ctx.beginPath();
    for (var i = 0; i < points * 2; i++) {
      var rr = i % 2 === 0 ? R : R * inner;
      var a = -Math.PI / 2 + (i * Math.PI) / points;
      var px = cx + Math.cos(a) * rr;
      var py = cy + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = Math.max(0.8, lw); ctx.stroke(); }
  }

  function decoSakura(ctx, cx, cy, r, hex, hex2, lw, rot) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot || 0);
    for (var i = 0; i < 5; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI * 2) / 5);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(r * 0.42, -r * 0.72, r, -r * 0.35, r, 0);
      ctx.bezierCurveTo(r, r * 0.35, r * 0.42, r * 0.72, 0, 0);
      ctx.closePath();
      ctx.fillStyle = cssColor(hex, 0.28);
      ctx.fill();
      ctx.strokeStyle = hex2;
      ctx.lineWidth = Math.max(0.8, lw * 0.55);
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = hex2;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(1.4, r * 0.16), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function decoLeafCorner(ctx, cx, cy, sx, sy, s, hex, hex2, lw, blur) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(sx, sy);
    ctx.lineCap = 'round';
    ctx.shadowColor = hex;
    ctx.shadowBlur = blur;
    ctx.strokeStyle = hex;
    ctx.lineWidth = Math.max(0.9, lw * 0.8);
    ctx.beginPath();
    ctx.moveTo(s * 0.95, 0);
    ctx.bezierCurveTo(s * 0.55, s * 0.02, s * 0.28, s * 0.18, s * 0.12, s * 0.55);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, s * 0.95);
    ctx.bezierCurveTo(s * 0.02, s * 0.55, s * 0.18, s * 0.28, s * 0.55, s * 0.12);
    ctx.stroke();
    ctx.shadowBlur = 0;
    decoLeaf(ctx, s * 0.42, s * 0.05, -0.9, s * 0.42, s * 0.1, hex);
    decoLeaf(ctx, s * 0.24, s * 0.24, 0.4, s * 0.36, s * 0.085, hex2);
    decoLeaf(ctx, s * 0.06, s * 0.45, -1.75, s * 0.4, s * 0.095, hex);
    decoLeaf(ctx, s * 0.36, s * 0.46, 0.8, s * 0.3, s * 0.07, hex2);
    decoLeaf(ctx, s * 0.58, s * 0.28, -2.5, s * 0.28, s * 0.065, hex2);
    ctx.restore();
  }

  function decoEdgeLeaves(ctx, ox, oy, ang, len, s, hex, hex2, lw) {
    ctx.save();
    ctx.translate(ox, oy);
    ctx.rotate(ang);
    var start = Math.max(s * 0.85, 30);
    var end = len - start;
    if (end > start + 8) {
      ctx.strokeStyle = hex;
      ctx.lineWidth = Math.max(0.8, lw * 0.55);
      ctx.beginPath();
      ctx.moveTo(start, 0);
      var count = Math.max(2, Math.round((end - start) / Math.max(16, s * 0.42)));
      for (var i = 1; i <= count; i++) {
        var xx = start + ((end - start) * i) / count;
        ctx.lineTo(xx, (i % 2 ? -1 : 1) * s * 0.04);
      }
      ctx.stroke();
      for (var k = 0; k < count; k++) {
        var lx = start + ((end - start) * (k + 0.5)) / count;
        decoLeaf(ctx, lx, 0, k % 2 ? -0.55 : 0.55, s * 0.28, s * 0.055, k % 2 ? hex : hex2);
      }
    }
    ctx.restore();
  }

  function decoBambooSides(ctx, x1, y1, w1, h1, s, hex, hex2, lw, blur) {
    var xs = [x1 + Math.max(8, s * 0.34), x1 + w1 - Math.max(8, s * 0.34)];
    for (var idx = 0; idx < 2; idx++) {
      var bx = xs[idx];
      var top = y1 + s * 0.5;
      var bot = y1 + h1 - s * 0.5;
      var segLen = Math.max(18, s * 0.52);
      ctx.save();
      ctx.strokeStyle = hex;
      ctx.lineWidth = Math.max(1.2, lw * 0.9);
      ctx.shadowColor = hex;
      ctx.shadowBlur = blur;
      for (var yy = top; yy < bot; yy += segLen) {
        var ye = Math.min(bot, yy + segLen * 0.86);
        ctx.beginPath();
        ctx.moveTo(bx, yy);
        ctx.lineTo(bx, ye);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(bx - Math.max(2, lw * 1.1), yy);
        ctx.lineTo(bx + Math.max(2, lw * 1.1), yy);
        ctx.stroke();
      }
      ctx.shadowBlur = 0;
      for (var k = 0; k < 3; k++) {
        var ly = top + (bot - top) * (0.18 + k * 0.3);
        var dir = idx === 0 ? 1 : -1;
        decoLeaf(ctx, bx, ly, dir > 0 ? -0.55 : Math.PI + 0.55, s * 0.5, s * 0.08, hex2);
        decoLeaf(ctx, bx, ly + s * 0.12, dir > 0 ? 0.25 : Math.PI - 0.25, s * 0.42, s * 0.07, hex);
      }
      ctx.restore();
    }
  }

  // 祥云角饰：圆润云头 + 内部卷纹
  function decoCloudCorner(ctx, cx, cy, sx, sy, s, hex, hex2, lw, blur) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(sx, sy);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = hex;
    ctx.shadowBlur = blur;
    ctx.strokeStyle = hex;
    ctx.lineWidth = lw;
    ctx.fillStyle = cssColor(hex, 0.12);
    ctx.beginPath();
    ctx.moveTo(s * 0.12, s * 0.62);
    ctx.bezierCurveTo(s * 0.04, s * 0.46, s * 0.16, s * 0.32, s * 0.3, s * 0.36);
    ctx.bezierCurveTo(s * 0.3, s * 0.18, s * 0.52, s * 0.08, s * 0.64, s * 0.22);
    ctx.bezierCurveTo(s * 0.8, s * 0.12, s * 0.96, s * 0.28, s * 0.88, s * 0.44);
    ctx.bezierCurveTo(s * 1.02, s * 0.56, s * 0.92, s * 0.74, s * 0.74, s * 0.68);
    ctx.bezierCurveTo(s * 0.66, s * 0.82, s * 0.46, s * 0.86, s * 0.38, s * 0.74);
    ctx.bezierCurveTo(s * 0.28, s * 0.82, s * 0.14, s * 0.76, s * 0.12, s * 0.62);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = hex2;
    ctx.lineWidth = Math.max(0.8, lw * 0.5);
    ctx.beginPath();
    ctx.arc(s * 0.42, s * 0.5, s * 0.14, Math.PI * 0.15, Math.PI * 1.75);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(s * 0.66, s * 0.52, s * 0.11, Math.PI * 0.9, Math.PI * 2.3);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(s * 0.1, s * 0.16);
    ctx.quadraticCurveTo(s * 0.32, s * 0.08, s * 0.38, s * 0.24);
    ctx.quadraticCurveTo(s * 0.3, s * 0.34, s * 0.2, s * 0.26);
    ctx.stroke();
    ctx.fillStyle = hex2;
    decoDiamond(ctx, s * 0.56, s * 0.5, Math.max(2, s * 0.055), true);
    ctx.restore();
  }

  // 沿边祥云飘带
  function decoCloudEdge(ctx, x, y, len, s, hex, hex2, lw) {
    if (len < 20) return;
    ctx.save();
    ctx.strokeStyle = cssColor(hex, 0.65);
    ctx.lineWidth = Math.max(1, lw * 0.45);
    ctx.lineCap = 'round';
    var waves = Math.max(2, Math.round(len / Math.max(40, s * 2.2)));
    ctx.beginPath();
    for (var i = 0; i <= 28; i++) {
      var u = i / 28;
      var px = x + len * u;
      var py = y + Math.sin(u * Math.PI * 2 * waves) * s * 0.12;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.fillStyle = hex2;
    for (var j = 0; j <= waves; j++) {
      var dx = x + len * (j / waves);
      decoDiamond(ctx, dx, y, Math.max(1.5, s * 0.06), true);
    }
    ctx.restore();
  }

  function decoDragonCorner(ctx, cx, cy, sx, sy, s, hex, hex2, lw, blur) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(sx, sy);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = hex;
    ctx.shadowBlur = blur;
    ctx.strokeStyle = hex;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(s * 0.08, s * 0.5);
    ctx.bezierCurveTo(s * 0.1, s * 0.18, s * 0.36, s * 0.04, s * 0.68, s * 0.12);
    ctx.bezierCurveTo(s * 0.86, s * 0.16, s * 0.94, s * 0.3, s * 0.82, s * 0.42);
    ctx.bezierCurveTo(s * 0.7, s * 0.54, s * 0.5, s * 0.5, s * 0.42, s * 0.58);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(s * 0.24, s * 0.22);
    ctx.quadraticCurveTo(s * 0.08, s * 0.06, s * 0.14, -s * 0.04);
    ctx.moveTo(s * 0.36, s * 0.12);
    ctx.quadraticCurveTo(s * 0.3, s * 0.02, s * 0.38, -s * 0.04);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(s * 0.42, s * 0.58);
    ctx.bezierCurveTo(s * 0.76, s * 0.62, s * 0.9, s * 0.78, s * 0.66, s * 0.88);
    ctx.bezierCurveTo(s * 0.44, s * 0.96, s * 0.28, s * 0.82, s * 0.42, s * 0.7);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = hex2;
    ctx.lineWidth = Math.max(0.8, lw * 0.55);
    ctx.beginPath();
    ctx.moveTo(s * 0.82, s * 0.42);
    ctx.quadraticCurveTo(s * 1.02, s * 0.56, s * 0.9, s * 0.72);
    ctx.moveTo(s * 0.66, s * 0.58);
    ctx.quadraticCurveTo(s * 0.72, s * 0.74, s * 0.6, s * 0.78);
    ctx.stroke();
    ctx.fillStyle = hex2;
    ctx.beginPath();
    ctx.arc(s * 0.34, s * 0.28, Math.max(1.2, s * 0.045), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 徽章中饰：羽翼 + 圆徽 + 八角星
  function decoCrest(ctx, cx, cy, r, hex, hex2, lw, blur, flip) {
    ctx.save();
    ctx.translate(cx, cy);
    if (flip) ctx.scale(1, -1);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = hex;
    ctx.shadowBlur = blur;
    for (var side = -1; side <= 1; side += 2) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.beginPath();
      ctx.moveTo(r * 0.55, -r * 0.05);
      ctx.bezierCurveTo(r * 1.25, -r * 0.55, r * 1.95, -r * 0.3, r * 2.15, r * 0.02);
      ctx.bezierCurveTo(r * 1.8, r * 0.04, r * 1.45, r * 0.22, r * 1.18, r * 0.42);
      ctx.bezierCurveTo(r * 0.95, r * 0.4, r * 0.7, r * 0.28, r * 0.55, r * 0.12);
      ctx.closePath();
      ctx.fillStyle = cssColor(hex, 0.18);
      ctx.fill();
      ctx.strokeStyle = hex;
      ctx.lineWidth = lw;
      ctx.stroke();
      ctx.strokeStyle = cssColor(hex2, 0.75);
      ctx.lineWidth = Math.max(0.8, lw * 0.45);
      ctx.beginPath();
      ctx.moveTo(r * 0.8, r * 0.03);
      ctx.quadraticCurveTo(r * 1.35, -r * 0.12, r * 1.8, 0);
      ctx.stroke();
      ctx.restore();
    }
    ctx.shadowBlur = 0;
    ctx.strokeStyle = hex;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.58, 0, Math.PI * 2);
    ctx.fillStyle = cssColor(hex2, 0.16);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = hex2;
    ctx.lineWidth = Math.max(0.8, lw * 0.5);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
    ctx.stroke();
    decoStarShape(ctx, 0, 0, r * 0.34, 8, 0.45, cssColor(hex2, 0.45), hex2, Math.max(0.8, lw * 0.45));
    ctx.fillStyle = hex2;
    decoDiamond(ctx, 0, -r * 0.78, Math.max(2, r * 0.12), true);
    decoDiamond(ctx, 0, r * 0.78, Math.max(2, r * 0.12), true);
    ctx.strokeStyle = hex;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(-r * 0.25, r * 0.72);
    ctx.quadraticCurveTo(-r * 0.45, r * 1.05, -r * 0.2, r * 1.12);
    ctx.moveTo(r * 0.25, r * 0.72);
    ctx.quadraticCurveTo(r * 0.45, r * 1.05, r * 0.2, r * 1.12);
    ctx.stroke();
    ctx.restore();
  }

  function decoMoon(ctx, cx, cy, r, hex, hex2, lw) {
    ctx.save();
    ctx.fillStyle = cssColor(hex, 0.22);
    ctx.strokeStyle = hex2;
    ctx.lineWidth = Math.max(0.9, lw * 0.55);
    ctx.beginPath();
    ctx.arc(cx, cy, r, Math.PI * 0.28, Math.PI * 1.72, false);
    ctx.arc(cx + r * 0.42, cy - r * 0.08, r * 0.82, Math.PI * 1.58, Math.PI * 0.42, true);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function decoSnowflake(ctx, cx, cy, r, hex, hex2, lw) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = hex;
    ctx.lineWidth = Math.max(0.8, lw * 0.55);
    ctx.lineCap = 'round';
    for (var i = 0; i < 6; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 3);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -r);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.55);
      ctx.lineTo(-r * 0.2, -r * 0.78);
      ctx.moveTo(0, -r * 0.55);
      ctx.lineTo(r * 0.2, -r * 0.78);
      ctx.moveTo(0, -r * 0.82);
      ctx.lineTo(-r * 0.15, -r * 0.98);
      ctx.moveTo(0, -r * 0.82);
      ctx.lineTo(r * 0.15, -r * 0.98);
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = hex2;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(1.2, r * 0.12), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function decoCrystal(ctx, cx, cy, sx, sy, s, hex, hex2, lw, blur) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(sx, sy);
    ctx.shadowColor = hex;
    ctx.shadowBlur = blur;
    var shards = [[0.1, 0.1, 0.78], [0.28, 0.06, 0.52], [0.06, 0.3, 0.54]];
    for (var i = 0; i < shards.length; i++) {
      var ox = s * shards[i][0];
      var oy = s * shards[i][1];
      var r = s * shards[i][2] * 0.55;
      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(Math.PI / 4 + i * 0.12);
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r * 0.48, 0);
      ctx.lineTo(0, r);
      ctx.lineTo(-r * 0.48, 0);
      ctx.closePath();
      ctx.fillStyle = cssColor(hex2, 0.18 + i * 0.05);
      ctx.fill();
      ctx.strokeStyle = i % 2 ? hex2 : hex;
      ctx.lineWidth = Math.max(0.8, lw * 0.55);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(0, r);
      ctx.moveTo(-r * 0.48, 0);
      ctx.lineTo(r * 0.48, 0);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  function decoEdgeDots(ctx, x1, y1, w1, h1, gap, r1, r2, hex, hex2, startOff) {
    var pts = [];
    var off = startOff || 0;
    for (var x = x1 + off; x <= x1 + w1 - off; x += gap) {
      pts.push([x, y1]);
      pts.push([x, y1 + h1]);
    }
    for (var y = y1 + off; y <= y1 + h1 - off; y += gap) {
      pts.push([x1, y]);
      pts.push([x1 + w1, y]);
    }
    for (var i = 0; i < pts.length; i++) {
      if (i % 5 === 0) {
        ctx.fillStyle = hex2;
        decoDiamond(ctx, pts[i][0], pts[i][1], r2, true);
      } else {
        ctx.fillStyle = i % 3 === 0 ? hex2 : hex;
        ctx.beginPath();
        ctx.arc(pts[i][0], pts[i][1], r1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function decoEdgeSparkles(ctx, x1, y1, w1, h1, gap, r, hex, hex2) {
    var pts = [];
    for (var x = x1 + gap; x <= x1 + w1 - gap; x += gap) {
      pts.push([x, y1]);
      pts.push([x, y1 + h1]);
    }
    for (var y = y1 + gap; y <= y1 + h1 - gap; y += gap) {
      pts.push([x1, y]);
      pts.push([x1 + w1, y]);
    }
    for (var i = 0; i < pts.length; i++) {
      if (i % 3 === 0) {
        decoStarShape(ctx, pts[i][0], pts[i][1], r * 1.5, 4, 0.32, cssColor(hex2, 0.75), null, 1);
      } else {
        ctx.fillStyle = cssColor(i % 2 ? hex : hex2, 0.55);
        ctx.beginPath();
        ctx.arc(pts[i][0], pts[i][1], r * 0.42, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  /* ---------- 自定义素材边框（网页 / 上传 SVG、图片拼装） ---------- */
  function decoCustomRoleInfo(roles, roleId) {
    var r = roles && roles[roleId];
    if (!r || !r.imgId) return null;
    var rec = M.imgOf(r.imgId);
    if (!rec || !rec.el) return null;
    var nw = rec.w || rec.el.naturalWidth || rec.el.width || 0;
    var nh = rec.h || rec.el.naturalHeight || rec.el.height || 0;
    if (!nw || !nh) return null;
    return {
      id: r.imgId,
      img: rec.el, nw: nw, nh: nh,
      flipX: !!r.flipX, flipY: !!r.flipY,
      repeat: r.repeat !== false
    };
  }

  function decoDrawImageTransformed(ctx, img, x, y, w, h, flipX, flipY) {
    ctx.save();
    ctx.translate(x + w / 2, y + h / 2);
    ctx.scale(flipX ? -1 : 1, flipY ? -1 : 1);
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    ctx.restore();
  }

  function decoDrawCustomEdge(ctx, info, x, y, w, h, horizontal) {
    if (!info || w <= 0 || h <= 0) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.translate(x + w / 2, y + h / 2);
    ctx.scale(info.flipX ? -1 : 1, info.flipY ? -1 : 1);
    ctx.translate(-w / 2, -h / 2);
    if (horizontal) {
      if (info.repeat) {
        var tw = h * (info.nw / info.nh);
        if (!isFinite(tw) || tw <= 0) tw = h;
        for (var px = 0; px < w; px += tw) ctx.drawImage(info.img, px, 0, tw + 0.6, h);
      } else {
        ctx.drawImage(info.img, 0, 0, w, h);
      }
    } else {
      if (info.repeat) {
        var lh = w * (info.nh / info.nw);
        if (!isFinite(lh) || lh <= 0) lh = w;
        for (var py = 0; py < h; py += lh) ctx.drawImage(info.img, 0, py, w, lh + 0.6);
      } else {
        ctx.drawImage(info.img, 0, 0, w, h);
      }
    }
    ctx.restore();
  }

  var decoCustomCornerColorCache = {};

  function decoCustomHex2(n) {
    return ('0' + Math.max(0, Math.min(255, Math.round(n))).toString(16)).slice(-2);
  }

  // 从四角素材中提取主色，作为「四边中线」的默认颜色
  function decoCustomCornerColor(roles) {
    if (!roles) return '';
    var ids = ['tl', 'tr', 'bl', 'br'];
    var keys = [];
    var recs = [];
    for (var i = 0; i < ids.length; i++) {
      var r = roles[ids[i]];
      if (!r || !r.imgId) continue;
      var rec = M.imgOf(r.imgId);
      if (!rec || !rec.el) continue;
      keys.push(ids[i] + ':' + r.imgId);
      recs.push(rec);
    }
    if (!recs.length) return '';
    var key = keys.join('|');
    if (Object.prototype.hasOwnProperty.call(decoCustomCornerColorCache, key)) return decoCustomCornerColorCache[key];
    var sumR = 0, sumG = 0, sumB = 0, sumW = 0;
    for (var k = 0; k < recs.length; k++) {
      try {
        var cw = 40, ch = 40;
        var cv = document.createElement('canvas');
        cv.width = cw;
        cv.height = ch;
        var c = cv.getContext('2d');
        c.drawImage(recs[k].el, 0, 0, cw, ch);
        var d = c.getImageData(0, 0, cw, ch).data;
        for (var p = 0; p < d.length; p += 4) {
          var a = d[p + 3];
          if (a < 40) continue;
          var w = a / 255;
          sumR += d[p] * w;
          sumG += d[p + 1] * w;
          sumB += d[p + 2] * w;
          sumW += w;
        }
      } catch (e) { /* 忽略无法读取的素材 */ }
    }
    var out = '';
    if (sumW > 0.5) out = '#' + decoCustomHex2(sumR / sumW) + decoCustomHex2(sumG / sumW) + decoCustomHex2(sumB / sumW);
    decoCustomCornerColorCache[key] = out;
    return out;
  }
  R.decoCustomCornerColor = decoCustomCornerColor;

  // 四边中线：在四边正中各画一条直线，颜色默认取自四角素材
  function decoCustomDrawSideLines(ctx, lines, roles, x0, y0, x1, y1) {
    if (!lines || lines.enabled !== true) return;
    var thick = Math.max(1, Math.min(40, Number(lines.thickness) || 2));
    var len = Math.max(10, Number(lines.length) || 200);
    var offset = Math.max(0, Math.min(120, Number(lines.offset) || 0));
    var color = typeof lines.color === 'string' ? lines.color.trim() : '';
    if (!color) color = decoCustomCornerColor(roles) || '#d8b36a';
    var fw = x1 - x0;
    var fh = y1 - y0;
    var cx = (x0 + x1) / 2;
    var cy = (y0 + y1) / 2;
    ctx.save();
    ctx.fillStyle = color;
    if (lines.top !== false) {
      var tw = Math.min(len, fw);
      ctx.fillRect(cx - tw / 2, y0 + offset, tw, thick);
    }
    if (lines.bottom !== false) {
      var bw = Math.min(len, fw);
      ctx.fillRect(cx - bw / 2, y1 - offset - thick, bw, thick);
    }
    if (lines.left !== false) {
      var lh = Math.min(len, fh);
      ctx.fillRect(x0 + offset, cy - lh / 2, thick, lh);
    }
    if (lines.right !== false) {
      var rh = Math.min(len, fh);
      ctx.fillRect(x1 - offset - thick, cy - rh / 2, thick, rh);
    }
    ctx.restore();
  }

  function drawDecoCustomFrame(ctx, L, W, H, winR, rawInset, roundAdapt, cornerState) {
    var custom = L.custom && typeof L.custom === 'object' ? L.custom : {};
    var roles = custom.roles && typeof custom.roles === 'object' ? custom.roles : {};
    var cornerSize = Math.max(4, Math.min(260, Number(custom.cornerSize) || 72));
    var edgeThick = Math.max(1, Math.min(90, Number(custom.edgeThickness) || 12));
    var centerSize = Math.max(4, Math.min(220, Number(custom.centerSize) || 36));
    // 圆角适配：边距接近 0 时自动内收，使边框与通知窗口圆角保持安全距离
    var inset = roundAdapt ? Math.max(rawInset, Math.min(winR * 0.85, Math.max(edgeThick + 2, cornerSize * 0.14))) : rawInset;
    var x0 = inset;
    var y0 = inset;
    var x1 = W - inset;
    var y1 = H - inset;
    var fw = x1 - x0;
    var fh = y1 - y0;
    if (fw <= 8 || fh <= 8) return;

    var info = {};
    var ids = ['tl', 'tr', 'bl', 'br', 'top', 'bottom', 'left', 'right', 'centerTop', 'centerBottom'];
    for (var i = 0; i < ids.length; i++) info[ids[i]] = decoCustomRoleInfo(roles, ids[i]);

    decoDrawCustomEdge(ctx, info.top, x0, y0, fw, edgeThick, true);
    decoDrawCustomEdge(ctx, info.bottom, x0, y1 - edgeThick, fw, edgeThick, true);
    decoDrawCustomEdge(ctx, info.left, x0, y0, edgeThick, fh, false);
    decoDrawCustomEdge(ctx, info.right, x1 - edgeThick, y0, edgeThick, fh, false);
    decoCustomDrawSideLines(ctx, custom.lines, roles, x0, y0, x1, y1);

    var cornerDefs = [
      { id: 'tl', x: x0, y: y0, right: false, bottom: false },
      { id: 'tr', x: x1, y: y0, right: true, bottom: false },
      { id: 'bl', x: x0, y: y1, right: false, bottom: true },
      { id: 'br', x: x1, y: y1, right: true, bottom: true }
    ];
    for (var ci = 0; ci < cornerDefs.length; ci++) {
      if (!cornerState[ci]) continue;
      var cInfo = info[cornerDefs[ci].id];
      if (!cInfo) continue;
      var sc = Math.min(cornerSize / cInfo.nw, cornerSize / cInfo.nh);
      var dw = cInfo.nw * sc;
      var dh = cInfo.nh * sc;
      var cx = cornerDefs[ci].right ? cornerDefs[ci].x - dw : cornerDefs[ci].x;
      var cy = cornerDefs[ci].bottom ? cornerDefs[ci].y - dh : cornerDefs[ci].y;
      decoDrawImageTransformed(ctx, cInfo.img, cx, cy, dw, dh, cInfo.flipX, cInfo.flipY);
    }

    // 可选顶部 / 底部中饰
    var topInfo = info.centerTop;
    if (topInfo) {
      var tdw = centerSize * (topInfo.nw / topInfo.nh);
      var tdh = centerSize;
      var ty = y0 - tdh * 0.2;
      if (ty < 0) ty = 0;
      decoDrawImageTransformed(ctx, topInfo.img, W / 2 - tdw / 2, ty, tdw, tdh, topInfo.flipX, topInfo.flipY);
    }
    var botInfo = info.centerBottom;
    if (botInfo) {
      var bdw = centerSize * (botInfo.nw / botInfo.nh);
      var bdh = centerSize;
      var by = y1 - bdh * 0.78;
      if (by + bdh > H) by = H - bdh;
      decoDrawImageTransformed(ctx, botInfo.img, W / 2 - bdw / 2, by, bdw, bdh, botInfo.flipX, botInfo.flipY);
    }
  }

  R.drawDecoCustomPreview = function (canvas, L, docW, docH, bgMode) {
    if (!canvas || !L) return;
    var W = Math.max(60, Number(docW) || 1368);
    var H = Math.max(40, Number(docH) || 318);
    var maxW = 820, maxH = 230;
    var s = Math.min(maxW / W, maxH / H);
    var cw = Math.max(60, Math.round(W * s));
    var ch = Math.max(40, Math.round(H * s));
    if (canvas.width !== cw) canvas.width = cw;
    if (canvas.height !== ch) canvas.height = ch;
    var ctx = canvas.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cw, ch);
    var mode = bgMode || 'dark';
    if (mode === 'light') {
      var lightBg = ctx.createLinearGradient(0, 0, W, H);
      lightBg.addColorStop(0, '#f7f9fc');
      lightBg.addColorStop(0.5, '#e8edf5');
      lightBg.addColorStop(1, '#dbe3ef');
      ctx.fillStyle = lightBg;
      ctx.fillRect(0, 0, W, H);
    } else if (mode === 'checker') {
      // 棋盘格背景：与透明 / 混合色素材形成对比
      var cs = Math.max(10, Math.round(Math.min(W, H) * 0.055));
      for (var cy0 = 0; cy0 < H; cy0 += cs) {
        for (var cx0 = 0; cx0 < W; cx0 += cs) {
          var odd = (Math.floor(cx0 / cs) + Math.floor(cy0 / cs)) % 2 === 1;
          ctx.fillStyle = odd ? '#2b3342' : '#1b212c';
          ctx.fillRect(cx0, cy0, cs, cs);
        }
      }
    } else {
      ctx.save();
      ctx.scale(cw / W, ch / H);
      var bg = ctx.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, '#2a2219');
      bg.addColorStop(0.5, '#181512');
      bg.addColorStop(1, '#241d15');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
      var glow = ctx.createRadialGradient(W / 2, H / 2, 4, W / 2, H / 2, Math.max(W, H) * 0.65);
      glow.addColorStop(0, 'rgba(190,145,88,.16)');
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
    ctx.save();
    ctx.scale(cw / W, ch / H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 ' + Math.max(14, Math.round(H * 0.11)) + 'px "Microsoft YaHei", serif';
    ctx.fillStyle = mode === 'light' ? 'rgba(48,60,82,.72)' : 'rgba(238,208,158,.9)';
    ctx.fillText('边框装饰预览', W / 2, H / 2 - H * 0.03);
    ctx.font = '400 ' + Math.max(9, Math.round(H * 0.045)) + 'px "Microsoft YaHei", sans-serif';
    ctx.fillStyle = mode === 'light' ? 'rgba(78,94,120,.55)' : 'rgba(214,194,162,.5)';
    ctx.fillText('SNH Backdrop Studio', W / 2, H / 2 + H * 0.085);
    var rawInset = Math.max(0, Math.min(Math.min(W, H) * 0.3, Number(L.inset) === undefined ? 0 : Number(L.inset)));
    var cornerState = M.decoCornerState ? M.decoCornerState(L.corners) : [true, true, true, true];
    drawDecoCustomFrame(ctx, L, W, H, 0, rawInset, false, cornerState);
    ctx.restore();
  };

  function drawDecoLayer(ctx, L, doc) {
    var W = doc.w;
    var H = doc.h;
    var style = L.style || 'frame';
    var hex = L.hex || '#d8b36a';
    var hex2 = L.hex2 || '#f4e2b0';
    var thick = Math.max(1, Math.min(24, Number(L.thick) || 3));
    var size = Math.max(4, Math.min(180, Number(L.size) === undefined ? 42 : Number(L.size)));
    var glow = Math.max(0, Math.min(80, Number(L.glow) || 0));
    var cornerState = M.decoCornerState(L.corners);
    var cut = style === 'chamfer' ? Math.max(6, Math.min(Math.min(W, H) * 0.22, size * 0.45)) : 0;
    // 圆角适配：通知窗口四角为圆角，边距接近 0 时自动内收并按窗口圆角走线，避免框线 / 角饰被裁掉
    var roundAdapt = L.round !== false && style !== 'chamfer';
    // SNH 通知窗口（成就 / 启动弹窗）的圆角为 20px
    var winR = Math.max(6, Math.min(20, Math.min(W, H) * 0.3));
    var rawInset = Math.max(0, Math.min(Math.min(W, H) * 0.3, Number(L.inset) === undefined ? 12 : Number(L.inset)));
    var inset = roundAdapt ? Math.max(rawInset, Math.min(Math.max(thick / 2 + 2, winR * 0.24), winR * 0.75)) : rawInset;
    var gap = Math.max(4, thick * 2.6 + 2);
    var i2 = inset + gap + thick;
    var x1 = inset;
    var y1 = inset;
    var w1 = W - inset * 2;
    var h1 = H - inset * 2;
    var x2 = i2;
    var y2 = i2;
    var w2 = W - i2 * 2;
    var h2 = H - i2 * 2;
    var outerRad = roundAdapt ? Math.max(0, winR - inset) : 0;
    var innerRad = roundAdapt ? Math.max(0, winR - i2) : 0;

    ctx.save();
    ctx.setLineDash([]);
    ctx.lineJoin = style === 'chamfer' ? 'miter' : 'round';
    ctx.lineCap = 'round';
    if (style === 'custom') {
      // 自定义素材边框不参与圆角适配，直接按素材原始比例与边距绘制
      drawDecoCustomFrame(ctx, L, W, H, winR, rawInset, false, cornerState);
      ctx.restore();
      return;
    }

    if (L.round !== false) {
      // 与 SNH 通知窗口一致的圆角裁切
      decoRectPath(ctx, 0, 0, W, H, 0, winR);
      ctx.clip();
    }

    // 外框主色线
    ctx.save();
    if (glow > 0) {
      ctx.shadowColor = hex;
      ctx.shadowBlur = glow;
    }
    ctx.strokeStyle = hex;
    ctx.lineWidth = thick;
    decoRectPath(ctx, x1, y1, w1, h1, cut, outerRad);
    ctx.stroke();
    ctx.restore();

    // 内框细线（辅色）
    if (w2 > 8 && h2 > 8) {
      ctx.save();
      ctx.strokeStyle = cssColor(hex2, 0.78);
      ctx.lineWidth = Math.max(1, thick * 0.45);
      decoRectPath(ctx, x2, y2, w2, h2, cut > 0 ? Math.max(3, cut * 0.55) : 0, innerRad);
      ctx.stroke();
      ctx.restore();
    }

    // 圆角适配时角饰锚点落在圆角弧线中点，避免贴边被窗口裁切
    var corOff = roundAdapt ? outerRad * (1 - Math.SQRT1_2) : 0;
    var cornersAll = [
      { x: x1 + corOff, y: y1 + corOff, sx: 1, sy: 1 },
      { x: x1 + w1 - corOff, y: y1 + corOff, sx: -1, sy: 1 },
      { x: x1 + corOff, y: y1 + h1 - corOff, sx: 1, sy: -1 },
      { x: x1 + w1 - corOff, y: y1 + h1 - corOff, sx: -1, sy: -1 }
    ];
    var pick = [];
    for (var cpi = 0; cpi < cornersAll.length; cpi++) {
      if (cornerState[cpi]) pick.push(cornersAll[cpi]);
    }

    if (style === 'flourish') {
      for (var fi = 0; fi < pick.length; fi++) {
        var fc = pick[fi];
        decoFlourishCorner(ctx, fc.x, fc.y, fc.sx, fc.sy, size, hex, hex2, thick, glow);
      }
    } else if (style === 'vine') {
      for (var vi = 0; vi < pick.length; vi++) {
        var vc = pick[vi];
        decoVineCorner(ctx, vc.x, vc.y, vc.sx, vc.sy, size * 1.05, hex, hex2, thick, glow);
      }
    } else if (style === 'burst') {
      for (var bi = 0; bi < pick.length; bi++) {
        var bc = pick[bi];
        decoBurstCorner(ctx, bc.x, bc.y, bc.sx, bc.sy, size, hex, hex2, thick, glow);
      }
    } else if (style === 'sakura') {
      decoEdgeDots(ctx, x1, y1 + 5, w1, h1 - 10, Math.max(22, size * 0.8), Math.max(1.2, thick * 0.45), Math.max(2.2, thick * 0.8), cssColor(hex, 0.55), hex2, size * 0.7);
      for (var ski = 0; ski < pick.length; ski++) {
        var skc = pick[ski];
        decoSakura(ctx, skc.x + skc.sx * size * 0.55, skc.y + skc.sy * size * 0.55, size * 0.42, hex, hex2, thick, ski * 0.7);
        decoLeaf(ctx, skc.x + skc.sx * size * 0.15, skc.y + skc.sy * size * 0.15, Math.atan2(skc.sy, skc.sx) - 0.5, size * 0.45, size * 0.07, hex);
      }
    } else if (style === 'leaf') {
      for (var lci = 0; lci < pick.length; lci++) {
        var lcc = pick[lci];
        decoLeafCorner(ctx, lcc.x, lcc.y, lcc.sx, lcc.sy, size, hex, hex2, thick, glow);
      }
      var lOff = Math.max(8, size * 0.28);
      decoEdgeLeaves(ctx, x1 + lOff, y1 + lOff, 0, w1 - lOff * 2, size * 0.8, hex, hex2, thick);
      decoEdgeLeaves(ctx, x1 + lOff, y1 + h1 - lOff, 0, w1 - lOff * 2, size * 0.8, hex, hex2, thick);
      decoEdgeLeaves(ctx, x1 + lOff, y1 + lOff, Math.PI / 2, h1 - lOff * 2, size * 0.8, hex, hex2, thick);
      decoEdgeLeaves(ctx, x1 + w1 - lOff, y1 + lOff, Math.PI / 2, h1 - lOff * 2, size * 0.8, hex, hex2, thick);
    } else if (style === 'bamboo') {
      decoBambooSides(ctx, x1, y1, w1, h1, size, hex, hex2, thick, glow);
      for (var bci = 0; bci < pick.length; bci++) {
        var bcc = pick[bci];
        decoLeaf(ctx, bcc.x + bcc.sx * size * 0.3, bcc.y + bcc.sy * size * 0.3, Math.atan2(bcc.sy, bcc.sx) - 0.4, size * 0.55, size * 0.075, hex2);
      }
    } else if (style === 'cloud') {
      for (var cli = 0; cli < pick.length; cli++) {
        var clc = pick[cli];
        decoCloudCorner(ctx, clc.x, clc.y, clc.sx, clc.sy, size, hex, hex2, thick, glow);
      }
      var clOff = Math.max(8, size * 0.32);
      decoCloudEdge(ctx, x1 + clOff, y1 + clOff * 0.55, Math.max(20, w1 - clOff * 2), size * 0.7, hex, hex2, thick);
      decoCloudEdge(ctx, x1 + clOff, y1 + h1 - clOff * 0.55, Math.max(20, w1 - clOff * 2), size * 0.7, hex, hex2, thick);
    } else if (style === 'dragon') {
      for (var dni = 0; dni < pick.length; dni++) {
        var dnc = pick[dni];
        decoDragonCorner(ctx, dnc.x, dnc.y, dnc.sx, dnc.sy, size, hex, hex2, thick, glow);
      }
      var dnOff = Math.max(8, size * 0.28);
      decoRibbonBand(ctx, x1 + dnOff, y1 + dnOff, Math.max(20, w1 - dnOff * 2), size * 0.8, hex, hex2, thick * 0.8, 0.6);
      decoRibbonBand(ctx, x1 + dnOff, y1 + h1 - dnOff, Math.max(20, w1 - dnOff * 2), size * 0.8, hex, hex2, thick * 0.8, 2.1);
    } else if (style === 'star') {
      for (var sti = 0; sti < pick.length; sti++) {
        var stc = pick[sti];
        decoStarShape(ctx, stc.x + stc.sx * size * 0.52, stc.y + stc.sy * size * 0.52, size * 0.46, 5, 0.42, cssColor(hex, 0.24), hex2, thick * 0.55);
        decoStarShape(ctx, stc.x + stc.sx * size * 0.52, stc.y + stc.sy * size * 0.52, size * 0.18, 4, 0.34, hex2, null, 1);
      }
      decoEdgeSparkles(ctx, x1, y1, w1, h1, Math.max(26, size * 0.85), Math.max(2, size * 0.08), hex, hex2);
    } else if (style === 'moon') {
      for (var moi = 0; moi < pick.length; moi++) {
        var moc = pick[moi];
        decoMoon(ctx, moc.x + moc.sx * size * 0.5, moc.y + moc.sy * size * 0.5, size * 0.46, hex, hex2, thick);
        decoStarShape(ctx, moc.x + moc.sx * size * 0.9, moc.y + moc.sy * size * 0.18, size * 0.14, 4, 0.32, hex2, null, 1);
      }
      decoEdgeSparkles(ctx, x1, y1, w1, h1, Math.max(34, size * 1.0), Math.max(1.8, size * 0.06), hex, hex2);
    } else if (style === 'snow') {
      for (var sni = 0; sni < pick.length; sni++) {
        var snc = pick[sni];
        decoSnowflake(ctx, snc.x + snc.sx * size * 0.52, snc.y + snc.sy * size * 0.52, size * 0.48, hex, hex2, thick);
      }
      var snGap = Math.max(30, size * 1.0);
      decoEdgeDots(ctx, x1, y1, w1, h1, snGap, Math.max(1.1, thick * 0.4), Math.max(2, thick * 0.7), cssColor(hex, 0.55), hex2, snGap * 0.5);
      decoSnowflake(ctx, W / 2, y1 + size * 0.32, size * 0.22, hex, hex2, thick * 0.7);
      decoSnowflake(ctx, W / 2, y1 + h1 - size * 0.32, size * 0.22, hex, hex2, thick * 0.7);
    } else if (style === 'crystal') {
      for (var cri = 0; cri < pick.length; cri++) {
        var crc = pick[cri];
        decoCrystal(ctx, crc.x + crc.sx * size * 0.4, crc.y + crc.sy * size * 0.4, crc.sx, crc.sy, size, hex, hex2, thick, glow);
      }
      var crOff = Math.max(8, size * 0.3);
      decoEdgeChain(ctx, x1 + crOff, y1 + crOff, 0, w1 - crOff * 2, size * 0.6, cssColor(hex, 0.55), hex2, thick * 0.7);
      decoEdgeChain(ctx, x1 + crOff, y1 + h1 - crOff, 0, w1 - crOff * 2, size * 0.6, cssColor(hex, 0.55), hex2, thick * 0.7);
    } else if (style === 'gem') {
      var gr = Math.max(10, Math.min(Math.min(W, H) * 0.16, size * 0.55));
      decoGem(ctx, W / 2, y1, gr, hex, hex2, thick, glow, false);
      decoGem(ctx, W / 2, H - y1, gr * 0.78, hex, hex2, thick, glow, true);
      ctx.fillStyle = hex2;
      for (var cgi = 0; cgi < cornersAll.length; cgi++) {
        decoDiamond(ctx, cornersAll[cgi].x, cornersAll[cgi].y, Math.max(2.2, thick * 0.9), true);
      }
    } else if (style === 'crest') {
      var crr = Math.max(10, Math.min(Math.min(W, H) * 0.16, size * 0.55));
      decoCrest(ctx, W / 2, y1, crr, hex, hex2, thick, glow, false);
      decoCrest(ctx, W / 2, H - y1, crr * 0.78, hex, hex2, thick, glow, true);
      ctx.fillStyle = hex2;
      for (var cci = 0; cci < cornersAll.length; cci++) {
        decoDiamond(ctx, cornersAll[cci].x, cornersAll[cci].y, Math.max(2.2, thick * 0.9), true);
      }
    } else if (style === 'chamfer') {
      var chR = Math.max(2.2, thick * 0.9);
      var chPts = [
        { x: x1 + cut / 2, y: y1 + cut / 2 },
        { x: x1 + w1 - cut / 2, y: y1 + cut / 2 },
        { x: x1 + cut / 2, y: y1 + h1 - cut / 2 },
        { x: x1 + w1 - cut / 2, y: y1 + h1 - cut / 2 }
      ];
      ctx.fillStyle = hex2;
      for (var chi = 0; chi < chPts.length; chi++) {
        decoDiamond(ctx, chPts[chi].x, chPts[chi].y, chR, true);
      }
    } else if (style === 'filigree') {
      // 全周花边：四角卷草 + 四条边的连续卷草纹
      for (var fli = 0; fli < pick.length; fli++) {
        var flc = pick[fli];
        decoFlourishCorner(ctx, flc.x, flc.y, flc.sx, flc.sy, size * 0.95, hex, hex2, thick, glow);
      }
      var inOff = Math.max(8, size * 0.36);
      decoEdgeScroll(ctx, x1 + inOff, y1 + inOff, 0, w1 - inOff * 2, size * 0.72, hex, hex2, thick);
      decoEdgeScroll(ctx, x1 + inOff, y1 + h1 - inOff, 0, w1 - inOff * 2, size * 0.72, hex, hex2, thick);
      decoEdgeScroll(ctx, x1 + inOff, y1 + inOff, Math.PI / 2, h1 - inOff * 2, size * 0.72, hex, hex2, thick);
      decoEdgeScroll(ctx, x1 + w1 - inOff, y1 + inOff, Math.PI / 2, h1 - inOff * 2, size * 0.72, hex, hex2, thick);
    } else if (style === 'celtic') {
      // 回纹结：四角交织圆环结 + 四条边回纹链
      for (var cki = 0; cki < pick.length; cki++) {
        var ckc = pick[cki];
        decoKnotCorner(ctx, ckc.x, ckc.y, ckc.sx, ckc.sy, size * 0.92, hex, hex2, thick, glow);
      }
      var cOff = Math.max(8, size * 0.34);
      decoEdgeChain(ctx, x1 + cOff, y1 + cOff, 0, w1 - cOff * 2, size * 0.72, hex, hex2, thick);
      decoEdgeChain(ctx, x1 + cOff, y1 + h1 - cOff, 0, w1 - cOff * 2, size * 0.72, hex, hex2, thick);
      decoEdgeChain(ctx, x1 + cOff, y1 + cOff, Math.PI / 2, h1 - cOff * 2, size * 0.72, hex, hex2, thick);
      decoEdgeChain(ctx, x1 + w1 - cOff, y1 + cOff, Math.PI / 2, h1 - cOff * 2, size * 0.72, hex, hex2, thick);
    } else if (style === 'ribbon') {
      // 丝带边：上下波浪丝带 + 角部卷草
      for (var rbi = 0; rbi < pick.length; rbi++) {
        var rbc = pick[rbi];
        decoFlourishCorner(ctx, rbc.x, rbc.y, rbc.sx, rbc.sy, size * 0.78, hex, hex2, thick, glow);
      }
      var rOff = Math.max(8, size * 0.34);
      var rLen = Math.max(20, w1 - rOff * 2);
      decoRibbonBand(ctx, x1 + rOff, y1 + rOff, rLen, size, hex, hex2, thick, 0);
      decoRibbonBand(ctx, x1 + rOff, y1 + h1 - rOff, rLen, size, hex, hex2, thick, Math.PI * 0.5);
    } else if (style === 'glowline') {
      // 流光边：上下金丝流光 + 星屑，四角小菱形
      var gOff = Math.max(8, size * 0.36);
      var gLen = Math.max(20, w1 - gOff * 2);
      decoGlowLine(ctx, x1 + gOff, y1 + gOff, gLen, size, hex, hex2, thick, glow, 11);
      decoGlowLine(ctx, x1 + gOff, y1 + h1 - gOff, gLen, size, hex, hex2, thick, glow, 47);
      ctx.fillStyle = hex2;
      for (var gli = 0; gli < cornersAll.length; gli++) {
        decoDiamond(ctx, cornersAll[gli].x, cornersAll[gli].y, Math.max(2, thick * 0.85), true);
      }
    } else {
      // 默认双线框：四角小菱形 + 内侧 L 形角标
      var fr = Math.max(2.4, thick * 1.05);
      for (var di = 0; di < pick.length; di++) {
        var dc = pick[di];
        ctx.fillStyle = hex2;
        decoDiamond(ctx, dc.x, dc.y, fr, true);
        var tick = Math.max(8, size * 0.55);
        ctx.strokeStyle = cssColor(hex2, 0.78);
        ctx.lineWidth = Math.max(1, thick * 0.45);
        ctx.beginPath();
        ctx.moveTo(dc.x + dc.sx * tick, dc.y + dc.sy * fr);
        ctx.lineTo(dc.x + dc.sx * (fr + 3), dc.y + dc.sy * (fr + 3));
        ctx.lineTo(dc.x + dc.sx * fr, dc.y + dc.sy * tick);
        ctx.stroke();
      }
      // 上下边中点小菱形点缀
      ctx.fillStyle = cssColor(hex2, 0.9);
      decoDiamond(ctx, W / 2, y1, Math.max(2, thick * 0.8), true);
      decoDiamond(ctx, W / 2, H - y1, Math.max(2, thick * 0.8), true);
    }
    ctx.restore();
  }

  R.drawDecoSample = function (canvas, style, hex, hex2) {
    canvas.width = 160;
    canvas.height = 160;
    var c = canvas.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, 160, 160);
    var bg = c.createLinearGradient(0, 0, 160, 160);
    bg.addColorStop(0, '#231c13');
    bg.addColorStop(1, '#0b0e14');
    c.fillStyle = bg;
    c.fillRect(0, 0, 160, 160);
    if (style === 'custom') {
      // 自定义素材小样：虚线外框 + 四角角饰 + 四边中点，表示由外部 SVG / 图片拼装
      var scol = hex || '#d8b36a';
      var scol2 = hex2 || '#f4e2b0';
      c.save();
      c.strokeStyle = cssColor(scol, 0.55);
      c.lineWidth = 1.2;
      c.setLineDash([5, 4]);
      c.strokeRect(24, 24, 112, 112);
      c.setLineDash([]);
      c.strokeStyle = scol2;
      c.lineWidth = 2.6;
      c.lineCap = 'square';
      var cr = 20;
      var corners = [[24, 24, 1, 1], [136, 24, -1, 1], [24, 136, 1, -1], [136, 136, -1, -1]];
      for (var sc = 0; sc < corners.length; sc++) {
        var cc = corners[sc];
        c.beginPath();
        c.moveTo(cc[0] + cc[2] * cr, cc[1]);
        c.lineTo(cc[0], cc[1]);
        c.lineTo(cc[0], cc[1] + cc[3] * cr);
        c.stroke();
      }
      c.fillStyle = cssColor(scol, 0.8);
      c.beginPath();
      c.moveTo(80, 20); c.lineTo(90, 28); c.lineTo(80, 36); c.lineTo(70, 28);
      c.closePath();
      c.fill();
      c.beginPath();
      c.moveTo(80, 124); c.lineTo(90, 132); c.lineTo(80, 140); c.lineTo(70, 132);
      c.closePath();
      c.fill();
      c.restore();
      return;
    }
    c.save();
    c.scale(2, 2);
    drawDecoLayer(c, {
      type: 'deco',
      style: style,
      hex: hex || '#d8b36a',
      hex2: hex2 || '#f4e2b0',
      thick: 1.3,
      size: 10,
      inset: 4,
      corners: '4',
      glow: 2.5
    }, { w: 80, h: 80 });
    c.restore();
  };

  _.drawDecoLayer = drawDecoLayer;
})();
