/* ===== SNH Backdrop Studio · 渲染引擎 · 边框图层 ===== */
(function () {
  'use strict';

  var SNH = window.SNH;
  var M = SNH.model;
  var R = SNH.render;
  var _ = (SNH._r = SNH._r || {});
  var cssColor = _.cssColor;
  var hexHue = _.hexHue;
  var hslCss = _.hslCss;
  var mixHex = _.mixHex;
  var roundRect = _.roundRect;

  /* ---------- 边框图层：围绕图标位置绘制不同风格 / 稀有度气的边框 ---------- */

  function addBorderSub(ctx, x, y, w, h, shape, radius) {
    if (shape === 'circle') {
      ctx.ellipse(x + w / 2, y + h / 2, Math.max(1, w / 2), Math.max(1, h / 2), 0, 0, Math.PI * 2);
    } else if (shape === 'round') {
      var r = Math.max(0, Math.min(radius || 0, w / 2, h / 2));
      if (r > 0.01) roundRect(ctx, x, y, w, h, r);
      else ctx.rect(x, y, w, h);
    } else {
      ctx.rect(x, y, w, h);
    }
  }

  function borderPath(ctx, x, y, w, h, shape, radius) {
    ctx.beginPath();
    addBorderSub(ctx, x, y, w, h, shape, radius);
  }

  // d > 0 向内缩，d < 0 向外扩，返回是否得到有效路径
  function insetBorder(ctx, x, y, w, h, d, shape, radius) {
    var nw = w - 2 * d;
    var nh = h - 2 * d;
    if (nw < 3 || nh < 3) return false;
    borderPath(ctx, x + d, y + d, nw, nh, shape, Math.max(0, (radius || 0) - d));
    return true;
  }

  // 在路径外侧 out 距离处描一圈线（用于双线 / 外框 / 宝石装饰环等）
  function strokeExpanded(ctx, x, y, w, h, shape, radius, out, lw, color) {
    if (!insetBorder(ctx, x, y, w, h, -out, shape, radius)) return false;
    ctx.lineWidth = lw;
    ctx.strokeStyle = color;
    ctx.stroke();
    return true;
  }

  function outerCorners(L, x, y, w, h, shape, out) {
    if (shape === 'circle') {
      var k = 0.7071;
      var rx = w / 2 + out;
      var ry = h / 2 + out;
      return [
        [L.x + k * rx, L.y - k * ry], [L.x + k * rx, L.y + k * ry],
        [L.x - k * rx, L.y + k * ry], [L.x - k * rx, L.y - k * ry]
      ];
    }
    return [[x - out, y - out], [x + w + out, y - out], [x + w + out, y + h + out], [x - out, y + h + out]];
  }

  function outerMids(L, x, y, w, h, shape, out) {
    if (shape === 'circle') {
      var rx = w / 2 + out;
      var ry = h / 2 + out;
      return [[L.x, L.y - ry], [L.x + rx, L.y], [L.x, L.y + ry], [L.x - rx, L.y]];
    }
    return [[L.x, y - out], [x + w + out, L.y], [L.x, y + h + out], [x - out, L.y]];
  }

  function star4(ctx, cx, cy, R, fill, stroke, lw) {
    var r = R * 0.28;
    ctx.beginPath();
    ctx.moveTo(cx, cy - R);
    ctx.quadraticCurveTo(cx + r, cy - r, cx + R, cy);
    ctx.quadraticCurveTo(cx + r, cy + r, cx, cy + R);
    ctx.quadraticCurveTo(cx - r, cy + r, cx - R, cy);
    ctx.quadraticCurveTo(cx - r, cy - r, cx, cy - R);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.lineWidth = lw || 1;
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  }

  function diamond(ctx, cx, cy, r, fill, stroke, lw) {
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r, cy);
    ctx.lineTo(cx, cy + r);
    ctx.lineTo(cx - r, cy);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.lineWidth = lw || 1;
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  }


  // 对称虚线：两端都以完整线段起始 / 收尾，用于保证边框四条边的虚线分布左右对称
  function strokeSymDash(ctx, x1, y1, x2, y2, dash, gap) {
    var dx = x2 - x1;
    var dy = y2 - y1;
    var len = Math.sqrt(dx * dx + dy * dy);
    if (len <= 0.01) return;
    if (len <= dash * 1.4) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      return;
    }
    var n = Math.max(1, Math.round((len + gap) / (dash + gap)));
    var d = (len - gap * (n - 1)) / n;
    if (d < dash * 0.35 && n > 1) {
      n -= 1;
      d = (len - gap * (n - 1)) / n;
    }
    var ux = dx / len;
    var uy = dy / len;
    for (var i = 0; i < n; i++) {
      var s = i * (d + gap);
      ctx.beginPath();
      ctx.moveTo(x1 + ux * s, y1 + uy * s);
      ctx.lineTo(x1 + ux * (s + d), y1 + uy * (s + d));
      ctx.stroke();
    }
  }

  // 虚线边框：四个角各画一段相连的实心转角，四条边再对称排布虚线，避免部分角连续、部分角断开
  function strokeDashedBorder(ctx, L, x, y, w, h, shape, radius, thick, hex) {
    var dash = Math.max(4, thick * 2.1);
    var gap = Math.max(3, thick * 1.8);
    ctx.lineCap = 'round';
    ctx.lineWidth = thick;
    ctx.strokeStyle = hex;
    if (shape === 'circle') {
      ctx.beginPath();
      ctx.ellipse(L.x, L.y, w / 2, h / 2, 0, 0, Math.PI * 2);
      ctx.setLineDash([dash, gap]);
      ctx.stroke();
      ctx.setLineDash([]);
      return;
    }
    var r = shape === 'round' ? Math.max(0, Math.min(radius || 0, w / 2, h / 2)) : 0;
    var arm = Math.max(thick * 1.9, 7);
    if (r > 0) {
      ctx.beginPath();
      ctx.moveTo(x + r + arm, y);
      ctx.lineTo(x + r, y);
      ctx.arc(x + r, y + r, r, -Math.PI / 2, Math.PI, true);
      ctx.lineTo(x, y + r + arm);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x + w - r - arm, y);
      ctx.lineTo(x + w - r, y);
      ctx.arc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
      ctx.lineTo(x + w, y + r + arm);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x + w, y + h - r - arm);
      ctx.lineTo(x + w, y + h - r);
      ctx.arc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
      ctx.lineTo(x + w - r - arm, y + h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x + r + arm, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.arc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
      ctx.lineTo(x, y + h - r - arm);
      ctx.stroke();
    } else {
      var sharpCorners = [
        [[x + arm, y], [x, y], [x, y + arm]],
        [[x + w - arm, y], [x + w, y], [x + w, y + arm]],
        [[x + w, y + h - arm], [x + w, y + h], [x + w - arm, y + h]],
        [[x + arm, y + h], [x, y + h], [x, y + h - arm]]
      ];
      for (var sc = 0; sc < sharpCorners.length; sc++) {
        ctx.beginPath();
        ctx.moveTo(sharpCorners[sc][0][0], sharpCorners[sc][0][1]);
        ctx.lineTo(sharpCorners[sc][1][0], sharpCorners[sc][1][1]);
        ctx.lineTo(sharpCorners[sc][2][0], sharpCorners[sc][2][1]);
        ctx.stroke();
      }
    }
    var off = arm + gap;
    strokeSymDash(ctx, x + r + off, y, x + w - r - off, y, dash, gap);
    strokeSymDash(ctx, x + w, y + r + off, x + w, y + h - r - off, dash, gap);
    strokeSymDash(ctx, x + w - r - off, y + h, x + r + off, y + h, dash, gap);
    strokeSymDash(ctx, x, y + h - r - off, x, y + r + off, dash, gap);
  }

  // 点线边框：四个角固定放一个圆点，四条边均匀补点，保证四角对称都有圆点
  function fillDottedBorder(ctx, L, x, y, w, h, shape, radius, thick, hex) {
    var rad = thick / 2;
    ctx.fillStyle = hex;
    function dotAt(cx, cy) {
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    if (shape === 'circle') {
      var crx = w / 2;
      var cry = h / 2;
      var per = Math.PI * (3 * (crx + cry) - Math.sqrt((3 * crx + cry) * (crx + 3 * cry)));
      var spacingC = Math.max(4, thick * 2.3);
      var cnt = Math.max(4, Math.round(per / spacingC / 4) * 4);
      for (var ci = 0; ci < cnt; ci++) {
        var ca = -Math.PI / 2 + (ci * Math.PI * 2) / cnt;
        dotAt(L.x + Math.cos(ca) * crx, L.y + Math.sin(ca) * cry);
      }
      return;
    }
    var r = shape === 'round' ? Math.max(0, Math.min(radius || 0, w / 2, h / 2)) : 0;
    var k = Math.SQRT1_2;
    if (r > 0) {
      dotAt(x + r - r * k, y + r - r * k);
      dotAt(x + w - r + r * k, y + r - r * k);
      dotAt(x + w - r + r * k, y + h - r + r * k);
      dotAt(x + r - r * k, y + h - r + r * k);
    } else {
      dotAt(x, y);
      dotAt(x + w, y);
      dotAt(x + w, y + h);
      dotAt(x, y + h);
    }
    var sp = Math.max(4, thick * 2.3);
    function dotsOnSide(x1, y1, x2, y2) {
      var dx = x2 - x1;
      var dy = y2 - y1;
      var len = Math.sqrt(dx * dx + dy * dy);
      if (len <= 0.01) return;
      var n = Math.max(0, Math.round(len / sp) - 1);
      for (var i = 1; i <= n; i++) {
        var t = i / (n + 1);
        dotAt(x1 + dx * t, y1 + dy * t);
      }
    }
    dotsOnSide(x + r, y, x + w - r, y);
    dotsOnSide(x + w, y + r, x + w, y + h - r);
    dotsOnSide(x + w - r, y + h, x + r, y + h);
    dotsOnSide(x, y + h - r, x, y + r);
  }

  function drawBorderLayer(ctx, L, lipInset) {
    var w = Math.max(4, Number(L.w) || 0);
    var h = Math.max(4, Number(L.h) || 0);
    var x = L.x - w / 2;
    var y = L.y - h / 2;
    var hex = L.hex || '#ffc94a';
    var hex2 = L.hex2 || '#ffffff';
    var thick = Math.max(0.5, Math.min(80, L.thick === undefined ? 8 : Number(L.thick)));
    var glow = Math.max(0, Math.min(80, L.glow === undefined ? 12 : Number(L.glow)));
    var shape = L.shape || 'rect';
    var radius = L.radius === undefined ? 18 : Number(L.radius);
    var style = L.style || 'solid';
    var minSide = Math.min(w, h);

    ctx.save();
    ctx.lineJoin = 'miter';

    // 主描边：路径本身就是「内缘贴图标」的那一圈（描边完全在图标外侧）
    function mainStroke() {
      borderPath(ctx, x, y, w, h, shape, radius);
      ctx.lineWidth = thick;
      ctx.strokeStyle = hex;
      ctx.stroke();
    }

    if (style === 'double') {
      mainStroke();
      var thin = Math.max(1, thick * 0.42);
      var gapD = Math.max(2, thick * 0.35);
      strokeExpanded(ctx, x, y, w, h, shape, radius, thick / 2 + gapD + thin / 2, thin, hex2);
    } else if (style === 'gradient') {
      var g = ctx.createLinearGradient(x, y, x + w, y + h);
      g.addColorStop(0, hex);
      g.addColorStop(1, hex2);
      borderPath(ctx, x, y, w, h, shape, radius);
      ctx.lineWidth = thick;
      ctx.strokeStyle = g;
      ctx.stroke();
    } else if (style === 'dashed') {
      strokeDashedBorder(ctx, L, x, y, w, h, shape, radius, thick, hex);
    } else if (style === 'dotted') {
      fillDottedBorder(ctx, L, x, y, w, h, shape, radius, thick, hex);
    } else if (style === 'beads') {
      borderPath(ctx, x, y, w, h, shape, radius);
      ctx.lineWidth = Math.max(1, thick * 0.35);
      ctx.strokeStyle = cssColor(hex, 0.55);
      ctx.stroke();
      ctx.lineCap = 'round';
      ctx.lineWidth = thick * 0.9;
      ctx.strokeStyle = hex2;
      ctx.setLineDash([Math.max(0.5, thick * 0.04), Math.max(4, thick * 2.4)]);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (style === 'glow') {
      ctx.shadowColor = hex;
      ctx.shadowBlur = glow * 2;
      borderPath(ctx, x, y, w, h, shape, radius);
      ctx.lineWidth = thick;
      ctx.strokeStyle = hex;
      ctx.stroke();
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.stroke();
    } else if (style === 'inner') {
      // 柔光：从框线内缘向外层层扩散，贴合图标时内缘正好压在图标边上
      var lg = Math.max(0.25, Math.min(2.4, (glow || 12) / 12));
      var bands = [[3.2, 0.12], [2.2, 0.24], [1.5, 0.4]];
      for (var bi = 0; bi < bands.length; bi++) {
        borderPath(ctx, x, y, w, h, shape, radius);
        ctx.lineWidth = thick * bands[bi][0] * lg;
        ctx.strokeStyle = cssColor(hex, bands[bi][1]);
        ctx.stroke();
      }
      mainStroke();
      borderPath(ctx, x, y, w, h, shape, radius);
      ctx.lineWidth = Math.max(1, thick * 0.32);
      ctx.strokeStyle = hex2;
      ctx.stroke();
    } else if (style === 'halo') {
      // 光环：宽柔光托底 + 实线主环 + 外侧细环
      ctx.shadowColor = hex;
      ctx.shadowBlur = Math.max(4, glow * 1.8);
      borderPath(ctx, x, y, w, h, shape, radius);
      ctx.lineWidth = thick * 1.4;
      ctx.strokeStyle = cssColor(hex, 0.55);
      ctx.stroke();
      ctx.shadowBlur = 0;
      mainStroke();
      var hthin = Math.max(1, thick * 0.36);
      strokeExpanded(ctx, x, y, w, h, shape, radius, thick / 2 + Math.max(3, thick * 0.6) + hthin / 2, hthin, hex2);
    } else if (style === 'neon') {
      ctx.shadowColor = hex;
      ctx.shadowBlur = Math.max(4, glow * 2.4);
      borderPath(ctx, x, y, w, h, shape, radius);
      ctx.lineWidth = thick * 1.15;
      ctx.strokeStyle = hex;
      ctx.stroke();
      ctx.stroke();
      ctx.shadowBlur = Math.max(2, glow * 1.15);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.lineWidth = Math.max(1, thick * 0.42);
      ctx.strokeStyle = hex2;
      ctx.stroke();
    } else if (style === 'bevel') {
      var bg = ctx.createLinearGradient(x, y, x + w, y + h);
      bg.addColorStop(0, mixHex(hex, '#ffffff', 0.62));
      bg.addColorStop(0.45, hex);
      bg.addColorStop(1, mixHex(hex, '#000000', 0.55));
      borderPath(ctx, x, y, w, h, shape, radius);
      ctx.lineWidth = thick;
      ctx.strokeStyle = bg;
      ctx.stroke();
      var bthin = Math.min(2, Math.max(1, thick * 0.2));
      strokeExpanded(ctx, x, y, w, h, shape, radius, thick / 2 + 0.8 + bthin / 2, bthin, 'rgba(0,0,0,.45)');
    } else if (style === 'relief') {
      // 浮雕：右下暗边 + 左上亮边 + 居中主色带，形成凸起的立体边框
      var relOff = Math.max(0.8, thick * 0.18);
      ctx.lineJoin = 'round';
      borderPath(ctx, x + relOff, y + relOff, w, h, shape, radius);
      ctx.lineWidth = thick;
      ctx.strokeStyle = mixHex(hex, '#000000', 0.58);
      ctx.stroke();
      borderPath(ctx, x - relOff, y - relOff, w, h, shape, radius);
      ctx.lineWidth = thick;
      ctx.strokeStyle = mixHex(hex, '#ffffff', 0.55);
      ctx.stroke();
      borderPath(ctx, x, y, w, h, shape, radius);
      ctx.lineWidth = thick * 0.68;
      ctx.strokeStyle = hex;
      ctx.stroke();
    } else if (style === 'shadow') {
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,.62)';
      ctx.shadowBlur = Math.max(4, glow);
      ctx.shadowOffsetX = thick * 0.4;
      ctx.shadowOffsetY = thick * 0.8;
      borderPath(ctx, x, y, w, h, shape, radius);
      ctx.lineWidth = thick;
      ctx.strokeStyle = hex;
      ctx.stroke();
      ctx.restore();
      ctx.stroke();
      var sthin = Math.max(1, thick * 0.28);
      strokeExpanded(ctx, x, y, w, h, shape, radius, thick / 2 + 1.2 + sthin / 2, sthin, cssColor(hex2, 0.55));
    } else if (style === 'corners') {
      if (shape === 'circle') {
        ctx.lineWidth = thick;
        ctx.strokeStyle = hex;
        ctx.lineCap = 'round';
        var seg = 0.36;
        for (var q = 0; q < 4; q++) {
          var a = Math.PI / 4 + q * Math.PI / 2;
          ctx.beginPath();
          ctx.ellipse(L.x, L.y, w / 2, h / 2, 0, a - seg, a + seg);
          ctx.stroke();
        }
      } else {
        var c = Math.min(Math.max(thick * 4, 22), minSide * 0.42);
        ctx.lineWidth = thick;
        ctx.strokeStyle = hex;
        ctx.lineCap = 'butt';
        var cs = [[x, y, 1, 1], [x + w, y, -1, 1], [x + w, y + h, -1, -1], [x, y + h, 1, -1]];
        for (var i = 0; i < 4; i++) {
          var p = cs[i];
          ctx.beginPath();
          ctx.moveTo(p[0] + c * p[2], p[1]);
          ctx.lineTo(p[0], p[1]);
          ctx.lineTo(p[0], p[1] + c * p[3]);
          ctx.stroke();
        }
      }
    } else if (style === 'cornerTabs') {
      // 包角：四个角用斜切三角片包住（类似相册包角），主色向辅色渐变并带内侧高光线
      var ctS = Math.min(Math.max(thick * 3.4, 24), minSide * 0.34);
      if (shape === 'circle') {
        ctx.lineCap = 'butt';
        ctx.lineWidth = thick * 1.6;
        ctx.strokeStyle = hex;
        var ctSeg = 0.32;
        for (var ctq = 0; ctq < 4; ctq++) {
          var cta = Math.PI / 4 + ctq * Math.PI / 2;
          ctx.beginPath();
          ctx.ellipse(L.x, L.y, w / 2, h / 2, 0, cta - ctSeg, cta + ctSeg);
          ctx.stroke();
        }
      } else {
        var ctGrad = ctx.createLinearGradient(x, y, x + w, y + h);
        ctGrad.addColorStop(0, hex);
        ctGrad.addColorStop(0.5, mixHex(hex, hex2, 0.42));
        ctGrad.addColorStop(1, hex);
        ctx.fillStyle = ctGrad;
        var ctTris = [
          [[x, y], [x + ctS, y], [x, y + ctS]],
          [[x + w, y], [x + w - ctS, y], [x + w, y + ctS]],
          [[x + w, y + h], [x + w - ctS, y + h], [x + w, y + h - ctS]],
          [[x, y + h], [x + ctS, y + h], [x, y + h - ctS]]
        ];
        for (var cti = 0; cti < ctTris.length; cti++) {
          var ctT = ctTris[cti];
          ctx.beginPath();
          ctx.moveTo(ctT[0][0], ctT[0][1]);
          ctx.lineTo(ctT[1][0], ctT[1][1]);
          ctx.lineTo(ctT[2][0], ctT[2][1]);
          ctx.closePath();
          ctx.fill();
        }
        ctx.lineWidth = Math.max(1, thick * 0.22);
        ctx.strokeStyle = cssColor(hex2, 0.72);
        for (var cth = 0; cth < ctTris.length; cth++) {
          var ctH = ctTris[cth];
          ctx.beginPath();
          ctx.moveTo(ctH[1][0], ctH[1][1]);
          ctx.lineTo(ctH[2][0], ctH[2][1]);
          ctx.stroke();
        }
      }
    } else if (style === 'rainbow') {
      // 虹彩：以主色色相为起点绕一圈旋转色相展开的彩色渐变 + 同色柔和外发光 + 内缘细高光
      var baseHue = hexHue(hex);
      var rStops = [];
      for (var rk = 0; rk <= 7; rk++) {
        rStops.push([rk / 7, hslCss(baseHue + rk * (360 / 7), 0.92, 0.63)]);
      }
      function rainbowStyle() {
        var rg;
        if (typeof ctx.createConicGradient === 'function') {
          rg = ctx.createConicGradient(-Math.PI / 2, L.x, L.y);
        } else {
          rg = ctx.createLinearGradient(x, y, x + w, y + h);
        }
        for (var ri = 0; ri < rStops.length; ri++) rg.addColorStop(rStops[ri][0], rStops[ri][1]);
        return rg;
      }
      if (glow > 0) {
        ctx.save();
        ctx.filter = 'blur(' + Math.max(1.5, Math.min(18, glow * 0.6)) + 'px)';
        borderPath(ctx, x, y, w, h, shape, radius);
        ctx.lineWidth = thick;
        ctx.strokeStyle = rainbowStyle();
        ctx.stroke();
        ctx.restore();
      }
      borderPath(ctx, x, y, w, h, shape, radius);
      ctx.lineWidth = thick;
      ctx.strokeStyle = rainbowStyle();
      ctx.stroke();
      // 内缘细高光：贴着图标内缘画，避免在彩色环带正中间出现一条白线
      var rbHl = Math.max(1, thick * 0.2);
      if (insetBorder(ctx, x, y, w, h, Math.max(0, (thick - rbHl) / 2), shape, radius)) {
        ctx.lineWidth = rbHl;
        ctx.strokeStyle = 'rgba(255,255,255,.38)';
        ctx.stroke();
      }
    } else if (style === 'aurora') {
      // 极光：以主色色相为基准向两侧展开的多段流彩渐变 + 辅色提亮 + 外发光 + 内缘细高光
      var auHue = hexHue(hex);
      var auroraStyle = function () {
        var ag;
        if (typeof ctx.createConicGradient === 'function') {
          ag = ctx.createConicGradient(-Math.PI / 2, L.x, L.y);
        } else {
          ag = ctx.createLinearGradient(x, y, x + w, y + h);
        }
        ag.addColorStop(0, hex);
        ag.addColorStop(0.2, hslCss(auHue - 32, 0.82, 0.6));
        ag.addColorStop(0.4, mixHex(hex, hex2, 0.58));
        ag.addColorStop(0.58, hslCss(auHue + 42, 0.86, 0.66));
        ag.addColorStop(0.78, hslCss(auHue + 88, 0.8, 0.64));
        ag.addColorStop(1, hex);
        return ag;
      };
      if (glow > 0) {
        ctx.save();
        ctx.filter = 'blur(' + Math.max(1.5, Math.min(18, glow * 0.65)) + 'px)';
        borderPath(ctx, x, y, w, h, shape, radius);
        ctx.lineWidth = thick * 1.1;
        ctx.strokeStyle = auroraStyle();
        ctx.stroke();
        ctx.restore();
      }
      borderPath(ctx, x, y, w, h, shape, radius);
      ctx.lineWidth = thick;
      ctx.strokeStyle = auroraStyle();
      ctx.stroke();
      var auHl = Math.max(1, thick * 0.2);
      if (insetBorder(ctx, x, y, w, h, Math.max(0, (thick - auHl) / 2), shape, radius)) {
        ctx.lineWidth = auHl;
        ctx.strokeStyle = 'rgba(255,255,255,.46)';
        ctx.stroke();
      }
    } else if (style === 'holo') {
      // 幻彩：全息镭射环带（斜向多色渐变 + 交替斜向高光 + 柔光 + 内缘细高光）
      var hoOut = thick / 2;
      var hoIw = w - thick;
      var hoIh = h - thick;
      if (hoIw > 2 && hoIh > 2) {
        var hoHue = hexHue(hex);
        if (glow > 0) {
          ctx.save();
          ctx.filter = 'blur(' + Math.max(1.5, Math.min(18, glow * 0.6)) + 'px)';
          borderPath(ctx, x, y, w, h, shape, radius);
          ctx.lineWidth = thick;
          ctx.strokeStyle = hex;
          ctx.stroke();
          ctx.restore();
        }
        ctx.save();
        ctx.beginPath();
        addBorderSub(ctx, x - hoOut, y - hoOut, w + thick, h + thick, shape, (radius || 0) + hoOut);
        addBorderSub(ctx, x + hoOut, y + hoOut, hoIw, hoIh, shape, Math.max(0, (radius || 0) - hoOut));
        ctx.clip('evenodd');
        var hoX = x - hoOut;
        var hoY = y - hoOut;
        var hoW = w + thick;
        var hoH = h + thick;
        var hog = ctx.createLinearGradient(hoX, hoY, hoX + hoW, hoY + hoH);
        hog.addColorStop(0, hslCss(hoHue - 28, 0.78, 0.62));
        hog.addColorStop(0.22, hex);
        hog.addColorStop(0.42, hslCss(hoHue + 42, 0.82, 0.72));
        hog.addColorStop(0.62, mixHex(hex, hex2, 0.72));
        hog.addColorStop(0.8, hslCss(hoHue + 92, 0.78, 0.68));
        hog.addColorStop(1, hslCss(hoHue + 18, 0.8, 0.6));
        ctx.fillStyle = hog;
        ctx.fillRect(hoX, hoY, hoW, hoH);
        var hos = ctx.createLinearGradient(hoX, hoY, hoX + hoW, hoY);
        hos.addColorStop(0, cssColor(hex2, 0));
        hos.addColorStop(0.14, cssColor(hex2, 0.04));
        hos.addColorStop(0.23, cssColor(hex2, 0.58));
        hos.addColorStop(0.3, cssColor(hex2, 0.05));
        hos.addColorStop(0.54, cssColor(hex2, 0));
        hos.addColorStop(0.63, cssColor(hex2, 0.36));
        hos.addColorStop(0.7, cssColor(hex2, 0.03));
        hos.addColorStop(1, cssColor(hex2, 0));
        ctx.fillStyle = hos;
        ctx.fillRect(hoX, hoY, hoW, hoH);
        ctx.restore();
        var hoHl = Math.max(1, thick * 0.16);
        if (insetBorder(ctx, x, y, w, h, Math.max(0, (thick - hoHl) / 2), shape, radius)) {
          ctx.lineWidth = hoHl;
          ctx.strokeStyle = 'rgba(255,255,255,.34)';
          ctx.stroke();
        }
      } else {
        mainStroke();
      }
    } else if (style === 'sunset') {
      // 霞光：主色到辅色的流彩渐变 + 宽柔光晕染 + 内缘亮线
      var suHue = hexHue(hex);
      var sunsetStyle = function () {
        var sug = ctx.createLinearGradient(x, y + h, x + w, y);
        sug.addColorStop(0, hslCss(suHue - 26, 0.78, 0.58));
        sug.addColorStop(0.35, hex);
        sug.addColorStop(0.68, mixHex(hex, hex2, 0.68));
        sug.addColorStop(1, hslCss(suHue + 34, 0.8, 0.64));
        return sug;
      };
      if (glow > 0) {
        ctx.save();
        ctx.filter = 'blur(' + Math.max(1.5, Math.min(18, glow * 0.8)) + 'px)';
        borderPath(ctx, x, y, w, h, shape, radius);
        ctx.lineWidth = thick * 1.25;
        ctx.strokeStyle = sunsetStyle();
        ctx.stroke();
        ctx.restore();
      }
      borderPath(ctx, x, y, w, h, shape, radius);
      ctx.lineWidth = thick;
      ctx.strokeStyle = sunsetStyle();
      ctx.stroke();
      var suHl = Math.max(1, thick * 0.2);
      if (insetBorder(ctx, x, y, w, h, Math.max(0, (thick - suHl) / 2), shape, radius)) {
        ctx.lineWidth = suHl;
        ctx.strokeStyle = 'rgba(255,255,255,.42)';
        ctx.stroke();
      }
    } else if (style === 'pedestal') {
      // 底座：图标下方的发光平台，粗细控制平台厚度，光晕控制外发光
      var pcx = L.x;
      // 滑块 10 对应原先 30 的体量，同时压扁成更宽更薄的平台
      var pedThick = thick * 4;
      var prx = w * (0.42 + 0.18 * Math.min(1, pedThick / 40));
      var pry = Math.max(2, Math.min(h * 0.13, pedThick * 0.62));
      var ppy = y + h * 0.94;
      ctx.save();
      // 光池
      ctx.save();
      ctx.translate(pcx, ppy + pry * 0.5);
      ctx.scale(prx * 1.55, pry * 2.1);
      var pool = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      pool.addColorStop(0, cssColor(hex, 0.5));
      pool.addColorStop(0.55, cssColor(hex, 0.18));
      pool.addColorStop(1, cssColor(hex, 0));
      ctx.fillStyle = pool;
      ctx.beginPath();
      ctx.arc(0, 0, 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      // 平台厚度
      ctx.beginPath();
      ctx.ellipse(pcx, ppy + pry * 0.58, prx, pry, 0, 0, Math.PI * 2);
      ctx.fillStyle = cssColor(mixHex(hex, '#000000', 0.45), 0.9);
      ctx.fill();
      // 平台顶面
      var pgrad = ctx.createLinearGradient(pcx - prx, 0, pcx + prx, 0);
      pgrad.addColorStop(0, hex);
      pgrad.addColorStop(0.5, hex2);
      pgrad.addColorStop(1, hex);
      if (glow > 0) {
        ctx.shadowColor = hex;
        ctx.shadowBlur = glow * 1.2;
      }
      ctx.beginPath();
      ctx.ellipse(pcx, ppy, prx, pry, 0, 0, Math.PI * 2);
      ctx.fillStyle = pgrad;
      ctx.fill();
      ctx.shadowBlur = 0;
      // 顶面内圈高光
      ctx.beginPath();
      ctx.ellipse(pcx, ppy - pry * 0.12, prx * 0.8, pry * 0.52, 0, 0, Math.PI * 2);
      ctx.strokeStyle = cssColor(hex2, 0.6);
      ctx.lineWidth = Math.max(1, thick * 0.12);
      ctx.stroke();
      ctx.restore();
    } else if (style === 'ornate') {
      mainStroke();
      var othin = Math.max(1, thick * 0.36);
      strokeExpanded(ctx, x, y, w, h, shape, radius, thick / 2 + 3 + othin / 2, othin, hex2);
      var rs = Math.min(Math.max(thick * 1.1, 4), minSide * 0.14);
      var gems = outerCorners(L, x, y, w, h, shape, thick / 2).concat(outerMids(L, x, y, w, h, shape, thick / 2));
      for (var k = 0; k < gems.length; k++) {
        diamond(ctx, gems[k][0], gems[k][1], rs, hex2, hex, Math.max(1, thick * 0.22));
      }
    } else if (style === 'frame') {
      // 双框：内缘贴住图标的细框 + 适度间距 + 外层粗框（间距按内框外缘到外框内缘计算）
      var fIn = Math.max(1, thick * 0.4);
      if (insetBorder(ctx, x, y, w, h, Math.max(0, (thick - fIn) / 2), shape, radius)) {
        ctx.lineWidth = fIn;
        ctx.strokeStyle = hex2;
        ctx.stroke();
      } else {
        borderPath(ctx, x, y, w, h, shape, radius);
        ctx.lineWidth = fIn;
        ctx.strokeStyle = hex2;
        ctx.stroke();
      }
      var fw = Math.max(2, thick * 0.75);
      var fgap = Math.max(2.5, thick * 0.45);
      var fOut = fIn + fgap + fw / 2 - thick / 2;
      strokeExpanded(ctx, x, y, w, h, shape, radius, fOut, fw, hex);
    } else if (style === 'triple') {
      mainStroke();
      var tthin2 = Math.max(1, thick * 0.34);
      var tgap = Math.max(2, thick * 0.5);
      var o1 = thick / 2 + tgap + tthin2 / 2;
      strokeExpanded(ctx, x, y, w, h, shape, radius, o1, tthin2, hex2);
      strokeExpanded(ctx, x, y, w, h, shape, radius, o1 + tthin2 + tgap, tthin2, cssColor(hex2, 0.65));
    } else if (style === 'sheen') {
      // 流光：环带内金属光泽渐变 + 斜向高光带 + 同色柔和外发光
      var shOut = thick / 2;
      var shIw = w - thick;
      var shIh = h - thick;
      if (shIw > 2 && shIh > 2) {
        if (glow > 0) {
          ctx.save();
          ctx.filter = 'blur(' + Math.max(1.5, Math.min(18, glow * 0.6)) + 'px)';
          borderPath(ctx, x, y, w, h, shape, radius);
          ctx.lineWidth = thick;
          ctx.strokeStyle = hex;
          ctx.stroke();
          ctx.restore();
        }
        ctx.save();
        ctx.beginPath();
        addBorderSub(ctx, x - shOut, y - shOut, w + thick, h + thick, shape, (radius || 0) + shOut);
        addBorderSub(ctx, x + shOut, y + shOut, shIw, shIh, shape, Math.max(0, (radius || 0) - shOut));
        ctx.clip('evenodd');
        var shX = x - shOut;
        var shY = y - shOut;
        var shW = w + thick;
        var shH = h + thick;
        var mg = ctx.createLinearGradient(shX, shY, shX + shW, shY + shH);
        mg.addColorStop(0, mixHex(hex, '#000000', 0.45));
        mg.addColorStop(0.28, hex);
        mg.addColorStop(0.48, mixHex(hex, '#ffffff', 0.55));
        mg.addColorStop(0.66, hex);
        mg.addColorStop(1, mixHex(hex, '#000000', 0.45));
        ctx.fillStyle = mg;
        ctx.fillRect(shX, shY, shW, shH);
        var sg = ctx.createLinearGradient(shX, shY, shX + shW, shY);
        sg.addColorStop(0, cssColor(hex2, 0));
        sg.addColorStop(0.18, cssColor(hex2, 0));
        sg.addColorStop(0.26, cssColor(hex2, 0.55));
        sg.addColorStop(0.34, cssColor(hex2, 0));
        sg.addColorStop(0.56, cssColor(hex2, 0));
        sg.addColorStop(0.63, cssColor(hex2, 0.32));
        sg.addColorStop(0.70, cssColor(hex2, 0));
        sg.addColorStop(1, cssColor(hex2, 0));
        ctx.fillStyle = sg;
        ctx.fillRect(shX, shY, shW, shH);
        ctx.restore();
      } else {
        mainStroke();
      }
    } else if (style === 'sparkle') {
      mainStroke();
      var pR = Math.min(Math.max(thick * 2.4, 8), minSide * 0.24);
      var pcs = outerCorners(L, x, y, w, h, shape, thick * 0.3);
      for (var pk = 0; pk < pcs.length; pk++) {
        star4(ctx, pcs[pk][0], pcs[pk][1], pR, hex2, hex, Math.max(1, thick * 0.16));
      }
      var pms = outerMids(L, x, y, w, h, shape, thick * 0.3);
      for (var pm = 0; pm < pms.length; pm++) {
        star4(ctx, pms[pm][0], pms[pm][1], pR * 0.52, hex2);
      }
    } else if (style === 'stripes') {
      // 斜纹带：把描边宽度范围当成一条环带，裁切后填斜向条纹
      var bOut = thick / 2;
      var iw = w - thick;
      var ih = h - thick;
      if (iw > 3 && ih > 3) {
        ctx.save();
        ctx.beginPath();
        addBorderSub(ctx, x - bOut, y - bOut, w + thick, h + thick, shape, (radius || 0) + bOut);
        addBorderSub(ctx, x + bOut, y + bOut, iw, ih, shape, Math.max(0, (radius || 0) - bOut));
        ctx.clip('evenodd');
        var bx = x - thick;
        var by = y - thick;
        var bw = w + thick * 2;
        var bh = h + thick * 2;
        ctx.fillStyle = hex;
        ctx.fillRect(bx, by, bw, bh);
        ctx.strokeStyle = hex2;
        ctx.lineWidth = Math.max(1, thick * 0.42);
        var stepS = Math.max(thick * 1.9, 4);
        for (var so = -bh; so < bw; so += stepS) {
          ctx.beginPath();
          ctx.moveTo(bx + so, by);
          ctx.lineTo(bx + so + bh, by + bh);
          ctx.stroke();
        }
        ctx.restore();
      } else {
        mainStroke();
      }
    } else {
      borderPath(ctx, x, y, w, h, shape, radius);
      ctx.lineWidth = thick;
      ctx.strokeStyle = hex;
      ctx.stroke();
    }

    // 导出时贴合图标的边框向内补画 1px 藏在图标下方（只延伸主环内缘，不改动原样式几何与外侧装饰）
    var skipLip = style === 'beads' || style === 'corners' || style === 'cornerTabs' || style === 'pedestal' || style === 'frame';
    if (lipInset > 0 && !skipLip) {
      var li = lipInset;
      var lx = x + thick / 2 + li / 2;
      var ly = y + thick / 2 + li / 2;
      var lw = w - thick - li;
      var lh = h - thick - li;
      if (lw > 0.5 && lh > 0.5) {
        var lr = shape === 'rect' ? Math.max(0, radius - thick / 2 - li / 2) : radius;
        ctx.save();
        ctx.lineJoin = 'miter';
        ctx.lineCap = 'butt';
        ctx.setLineDash([]);
        borderPath(ctx, lx, ly, lw, lh, shape, lr);
        ctx.lineWidth = li;
        if (style === 'gradient' || style === 'aurora' || style === 'holo' || style === 'sunset') {
          var lgrad = ctx.createLinearGradient(lx, ly, lx + lw, ly + lh);
          lgrad.addColorStop(0, hex);
          lgrad.addColorStop(1, hex2);
          ctx.strokeStyle = lgrad;
        } else if (style === 'bevel') {
          var lbg = ctx.createLinearGradient(lx, ly, lx + lw, ly + lh);
          lbg.addColorStop(0, mixHex(hex, '#ffffff', 0.62));
          lbg.addColorStop(0.45, hex);
          lbg.addColorStop(1, mixHex(hex, '#000000', 0.55));
          ctx.strokeStyle = lbg;
        } else if (style === 'rainbow') {
          var lbaseHue = hexHue(hex);
          var lrg;
          if (typeof ctx.createConicGradient === 'function') {
            lrg = ctx.createConicGradient(-Math.PI / 2, L.x, L.y);
          } else {
            lrg = ctx.createLinearGradient(lx, ly, lx + lw, ly + lh);
          }
          for (var lrk = 0; lrk <= 7; lrk++) {
            lrg.addColorStop(lrk / 7, hslCss(lbaseHue + lrk * (360 / 7), 0.92, 0.63));
          }
          ctx.strokeStyle = lrg;
        } else if (style === 'dashed') {
          ctx.strokeStyle = hex;
          ctx.lineCap = 'round';
          ctx.setLineDash([Math.max(4, thick * 2.4), Math.max(3, thick * 1.7)]);
        } else if (style === 'dotted') {
          ctx.strokeStyle = hex;
          ctx.lineCap = 'round';
          ctx.setLineDash([Math.max(0.5, thick * 0.04), Math.max(4, thick * 2.2)]);
        } else {
          ctx.strokeStyle = hex;
        }
        ctx.stroke();
        ctx.restore();
      }
    }

    ctx.restore();
  }

  /* 属性面板里的边框样式小样（正方形，160×160 像素） */
  R.drawBorderSample = function (canvas, style, hex, hex2) {
    var W = 80;
    var H = 80;
    canvas.width = 160;
    canvas.height = 160;
    var c = canvas.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.save();
    c.scale(2, 2);
    var fake = {
      type: 'border',
      style: style,
      shape: 'rect',
      radius: 10,
      x: W / 2,
      y: H / 2,
      w: 48,
      h: 48,
      thick: 3.2,
      glow: 5,
      hex: hex || '#3f8cff',
      hex2: hex2 || '#ffffff'
    };
    if (style === 'corners') {
      fake.w = 52;
      fake.h = 52;
    }
    drawBorderLayer(c, fake);
    c.restore();
  };

  _.diamond = diamond;
  _.drawBorderLayer = drawBorderLayer;
  _.star4 = star4;
})();
