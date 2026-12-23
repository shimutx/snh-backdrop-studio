/* ===== SNH Backdrop Studio · 渲染引擎 ===== */
(function () {
  'use strict';

  var SNH = window.SNH;
  var M = SNH.model;
  var R = (SNH.render = {});

  var BLEND_MAP = {
    normal: 'source-over',
    multiply: 'multiply',
    screen: 'screen',
    overlay: 'overlay',
    'soft-light': 'soft-light',
    'hard-light': 'hard-light',
    darken: 'darken',
    lighten: 'lighten',
    'color-dodge': 'color-dodge',
    color: 'color',
    luminosity: 'luminosity',
    difference: 'difference'
  };

  /* 预览通知标题图标：使用 SNH 主程序原图（奖杯 / 铃铛，96×96），以内嵌 data URI 形式保存，
     Data 文件夹不上传 GitHub，内嵌后线上与离线都能直接显示。 */
  var PREVIEW_GLYPH_SRC = {
    trophy: 'data:image/png;base64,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',
    bell: 'data:image/png;base64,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'
  };
  var previewGlyphCache = {};
  function previewGlyphRec(kind) {
    var src = PREVIEW_GLYPH_SRC[kind];
    if (!src) return null;
    var rec = previewGlyphCache[kind];
    if (!rec) {
      var im = new Image();
      rec = previewGlyphCache[kind] = { el: im, loaded: false };
      im.onload = function () {
        rec.loaded = true;
        try { if (R.paint) R.paint(); } catch (e) {}
      };
      im.onerror = function () {
        rec.loaded = false;
      };
      im.src = src;
    }
    return rec;
  }
  Object.keys(PREVIEW_GLYPH_SRC).forEach(function (k) { previewGlyphRec(k); });
  R.previewGlyphReady = function (kind) {
    var rec = previewGlyphRec(kind);
    return rec && rec.loaded && rec.el && rec.el.naturalWidth ? (rec.el.naturalWidth + 'x' + rec.el.naturalHeight) : '';
  };

  var cacheMap = new Map();
  var tmp = null;

  // 临时隐藏选中框与操作点（在右侧切换边框样式时用来干净地预览效果）
  R.hideSelection = false;

  function makeCanvas(w, h) {
    var c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  }

  function tmpCanvas(w, h) {
    if (!tmp) tmp = makeCanvas(w, h);
    else if (tmp.width !== w || tmp.height !== h) {
      tmp.width = w;
      tmp.height = h;
    }
    return tmp;
  }

  R.hexToRgb = function (hex) {
    var s = String(hex || '#000000').replace('#', '');
    if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
    var n = parseInt(s, 16);
    if (isNaN(n)) n = 0;
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  };

  function cssColor(hex, a) {
    var c = R.hexToRgb(hex);
    var al = a === undefined ? 1 : Math.max(0, Math.min(1, a));
    return 'rgba(' + c.r + ',' + c.g + ',' + c.b + ',' + al + ')';
  }

  R.cssColor = cssColor;

  // 色相换算：虹彩渐变以主色色相为起点绕一圈展开
  function hexHue(hex) {
    var c = R.hexToRgb(hex);
    var r = c.r / 255, g = c.g / 255, b = c.b / 255;
    var max = Math.max(r, g, b), min = Math.min(r, g, b);
    var d = max - min;
    if (d < 1e-6) return 0;
    var h;
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
    return h;
  }

  function hslCss(h, s, l) {
    h = ((h % 360) + 360) % 360;
    var c = (1 - Math.abs(2 * l - 1)) * s;
    var x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    var m = l - c / 2;
    var r = 0, g = 0, b = 0;
    if (h < 60) { r = c; g = x; }
    else if (h < 120) { r = x; g = c; }
    else if (h < 180) { g = c; b = x; }
    else if (h < 240) { g = x; b = c; }
    else if (h < 300) { r = x; b = c; }
    else { r = c; b = x; }
    return 'rgb(' + Math.round((r + m) * 255) + ',' + Math.round((g + m) * 255) + ',' + Math.round((b + m) * 255) + ')';
  }

  /* ---------- 文字图层测量 ---------- */
  var textMeasureCtx = null;

  var TEXT_FAMILIES = {
    // 全部使用 Windows / macOS 系统自带字体，无需额外下载
    sans: '"SimHei", "Heiti SC", "Microsoft YaHei", sans-serif',
    yahei: '"Microsoft YaHei", "PingFang SC", sans-serif',
    serif: '"SimSun", "Songti SC", "STSong", serif',
    kaiti: '"KaiTi", "STKaiti", "Kaiti SC", "SimKai", serif',
    fangsong: '"FangSong", "STFangsong", "FangSong_GB2312", "FangSong SC", serif',
    deng: '"DengXian", "Microsoft YaHei", "PingFang SC", sans-serif',
    youyuan: '"YouYuan", "Yuanti SC", "Microsoft YaHei", sans-serif',
    lishu: '"LiSu", "STLiti", "Liti SC", "SimLi", serif',
    // 兼容旧工程中保存过的网络字体 / 手写字体字段，统一回退到系统自带字体
    mashan: '"KaiTi", "STKaiti", "Kaiti SC", "SimKai", serif',
    longcang: '"KaiTi", "STKaiti", "Kaiti SC", "SimKai", serif',
    zhimang: '"KaiTi", "STKaiti", "Kaiti SC", "SimKai", serif',
    kuaile: '"Microsoft YaHei", "PingFang SC", sans-serif',
    huangyou: '"Microsoft YaHei", "PingFang SC", sans-serif',
    xiaowei: '"SimSun", "Songti SC", "STSong", serif',
    mono: 'Consolas, "Cascadia Mono", "Courier New", monospace',
    heavy: '"SimHei", "Heiti SC", "Microsoft YaHei", sans-serif',
    round: '"YouYuan", "Yuanti SC", "Microsoft YaHei", sans-serif',
    xingkai: '"STXingkai", "Xingkai SC", "KaiTi", "STKaiti", serif',
    xinwei: '"STXinwei", "Weibei SC", "KaiTi", "STKaiti", serif',
    hupo: '"STHupo", "Hupo", "SimHei", sans-serif',
    caiyun: '"STCaiyun", "Caiyun", "SimHei", sans-serif'
  };

  function textFontOf(L, size) {
    var fam = TEXT_FAMILIES[L.font] || TEXT_FAMILIES.sans;
    var px = Math.max(4, Number(size) || 40);
    return (L.italic ? 'italic ' : '') + (L.bold ? '700 ' : '400 ') + px + 'px ' + fam;
  }

  function textMetrics(L) {
    if (!textMeasureCtx) textMeasureCtx = makeCanvas(8, 8).getContext('2d');
    var size = Math.max(4, Number(L.size) || 40);
    textMeasureCtx.font = textFontOf(L, size);
    var lines = String(L.text == null ? '' : L.text).split('\n');
    if (!lines.length) lines = [''];
    var maxW = 0;
    for (var i = 0; i < lines.length; i++) {
      var mw = textMeasureCtx.measureText(lines[i]).width;
      if (mw > maxW) maxW = mw;
    }
    var lineH = size * Math.max(0.6, Number(L.lineH) || 1.25);
    return {
      w: Math.max(size * 0.6, maxW),
      h: Math.max(size, lineH * lines.length),
      lineH: lineH,
      lines: lines,
      size: size
    };
  }

  R.textMetrics = textMetrics;
  R.textFontOf = textFontOf;

  /* ---------- 图层几何 ---------- */
  R.layerBBox = function (layer) {
    if (layer.type === 'border' || layer.type === 'backdrop') {
      var bw = Math.max(4, Number(layer.w) || 0);
      var bh = Math.max(4, Number(layer.h) || 0);
      return { x: layer.x - bw / 2, y: layer.y - bh / 2, w: bw, h: bh };
    }
    if (layer.type === 'line') {
      var lw2 = Math.max(4, Number(layer.w) || 0);
      var lh2 = Math.max(6, (Number(layer.thick) || 3) * 1.6 + 2);
      return { x: layer.x - lw2 / 2, y: layer.y - lh2 / 2, w: lw2, h: lh2 };
    }
    if (layer.type === 'text') {
      var tm = textMetrics(layer);
      var tr = ((layer.rot || 0) * Math.PI) / 180;
      var tca = Math.abs(Math.cos(tr));
      var tsa = Math.abs(Math.sin(tr));
      return {
        x: layer.x - (tm.w * tca + tm.h * tsa) / 2,
        y: layer.y - (tm.w * tsa + tm.h * tca) / 2,
        w: tm.w * tca + tm.h * tsa,
        h: tm.w * tsa + tm.h * tca
      };
    }
    var rec = M.imgOf(layer.srcId);
    if (!rec) return null;
    var w = rec.w * layer.sx;
    var h = rec.h * layer.sy;
    var rad = (layer.rot || 0) * Math.PI / 180;
    var c = Math.abs(Math.cos(rad));
    var s = Math.abs(Math.sin(rad));
    return { x: layer.x - (w * c + h * s) / 2, y: layer.y - (w * s + h * c) / 2, w: w * c + h * s, h: w * s + h * c };
  };

  /* ---------- 渐变 ---------- */
  function mixedStop(c1, c2) {
    var a = R.hexToRgb(c1.hex);
    var b = R.hexToRgb(c2.hex);
    return cssColor(
      '#' + [Math.round((a.r + b.r) / 2), Math.round((a.g + b.g) / 2), Math.round((a.b + b.b) / 2)]
        .map(function (v) { return ('0' + v.toString(16)).slice(-2); }).join(''),
      (c1.a + c2.a) / 2
    );
  }

  function gradientOf(ctx, L) {
    var g;
    if (L.mode === 'radial') {
      var rr = Math.max(1, Math.hypot(L.x2 - L.x1, L.y2 - L.y1));
      g = ctx.createRadialGradient(L.x1, L.y1, 0, L.x1, L.y1, rr);
    } else {
      g = ctx.createLinearGradient(L.x1, L.y1, L.x2, L.y2);
    }
    g.addColorStop(0, cssColor(L.c1.hex, L.c1.a));
    if (L.mid > 0.002 && L.mid < 0.998) g.addColorStop(L.mid, mixedStop(L.c1, L.c2));
    g.addColorStop(1, cssColor(L.c2.hex, L.c2.a));
    return g;
  }

  /* ---------- 图片图层 ---------- */
  function buildFilter(L) {
    var parts = [];
    if (L.blur > 0) parts.push('blur(' + L.blur + 'px)');
    if (L.bright !== 100) parts.push('brightness(' + L.bright + '%)');
    if (L.contrast !== 100) parts.push('contrast(' + L.contrast + '%)');
    if (L.saturate !== 100) parts.push('saturate(' + L.saturate + '%)');
    return parts.join(' ');
  }

  function paintImage(c, L, rec) {
    var w = rec.w * L.sx;
    var h = rec.h * L.sy;
    c.translate(L.x, L.y);
    c.rotate(((L.rot || 0) * Math.PI) / 180);
    c.scale(L.flipX ? -1 : 1, L.flipY ? -1 : 1);
    c.drawImage(rec.el, -w / 2, -h / 2, w, h);
  }

  // 淡出基准 = 图层与画布的可见交集，保证「淡出范围」始终作用在看得见的部分
  function visibleRect(L, doc) {
    var bbox = R.layerBBox(L);
    if (!bbox) return null;
    var x = Math.max(bbox.x, 0);
    var y = Math.max(bbox.y, 0);
    var w = Math.min(bbox.x + bbox.w, doc.w) - x;
    var h = Math.min(bbox.y + bbox.h, doc.h) - y;
    if (w <= 0 || h <= 0) return null;
    return { x: x, y: y, w: w, h: h };
  }

  function fadeGradientFor(c, L, r) {
    var k = Math.max(0, Math.min(100, L.fade.size)) / 100;
    var g;
    if (L.fade.edge === 'left') {
      g = c.createLinearGradient(r.x, 0, r.x + r.w * k, 0);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, 'rgba(0,0,0,1)');
    } else if (L.fade.edge === 'right') {
      g = c.createLinearGradient(r.x + r.w, 0, r.x + r.w * (1 - k), 0);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, 'rgba(0,0,0,1)');
    } else if (L.fade.edge === 'top') {
      g = c.createLinearGradient(0, r.y, 0, r.y + r.h * k);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, 'rgba(0,0,0,1)');
    } else {
      g = c.createLinearGradient(0, r.y + r.h, 0, r.y + r.h * (1 - k));
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, 'rgba(0,0,0,1)');
    }
    return g;
  }

  function drawImageLayer(ctx, L, doc) {
    var rec = M.imgOf(L.srcId);
    if (!rec) return;

    var filter = buildFilter(L);
    var fading = L.fade && L.fade.edge !== 'none' && L.fade.size > 0;
    var vis = fading ? visibleRect(L, doc) : null;

    if (!filter && (!fading || !vis)) {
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

    if (vis) {
      tc.save();
      tc.globalCompositeOperation = 'destination-in';
      tc.fillStyle = fadeGradientFor(tc, L, vis);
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

  function num(v, lo, hi, dft) {
    var n = Number(v);
    if (!isFinite(n)) n = dft;
    return Math.max(lo, Math.min(hi, n));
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

  /* ---------- 边框图层：围绕图标位置绘制不同风格 / 稀有度气的边框 ---------- */
  function mixHex(a, b, t) {
    var A = R.hexToRgb(a);
    var B = R.hexToRgb(b);
    var r = Math.round(A.r + (B.r - A.r) * t);
    var g = Math.round(A.g + (B.g - A.g) * t);
    var bl = Math.round(A.b + (B.b - A.b) * t);
    return '#' + [r, g, bl].map(function (v) { return ('0' + v.toString(16)).slice(-2); }).join('');
  }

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

  function chamferPath(ctx, x, y, w, h, c) {
    ctx.beginPath();
    ctx.moveTo(x + c, y);
    ctx.lineTo(x + w - c, y);
    ctx.lineTo(x + w, y + c);
    ctx.lineTo(x + w, y + h - c);
    ctx.lineTo(x + w - c, y + h);
    ctx.lineTo(x + c, y + h);
    ctx.lineTo(x, y + h - c);
    ctx.lineTo(x, y + c);
    ctx.closePath();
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
    } else if (style === 'tech') {
      var tthin = Math.max(1, thick * 0.36);
      if (shape === 'circle') {
        mainStroke();
        if (insetBorder(ctx, x, y, w, h, -(thick / 2 + 3 + tthin / 2), shape, radius)) {
          ctx.lineWidth = tthin;
          ctx.strokeStyle = hex2;
          ctx.setLineDash([thick * 2, thick * 1.2]);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      } else {
        var ch = Math.min(Math.max(thick * 2.6, 12), minSide * 0.2, 34);
        chamferPath(ctx, x, y, w, h, ch);
        ctx.lineWidth = thick;
        ctx.strokeStyle = hex;
        ctx.stroke();
        var outT = thick / 2 + Math.max(2, thick * 0.4) + tthin / 2;
        chamferPath(ctx, x - outT, y - outT, w + 2 * outT, h + 2 * outT, ch + outT * 0.6);
        ctx.lineWidth = tthin;
        ctx.strokeStyle = hex2;
        ctx.stroke();
      }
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
    var skipLip = style === 'beads' || style === 'corners' || style === 'cornerTabs' || style === 'tech' || style === 'frame';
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

  /* ---------- 线条图层：通知标题 / 成就标题 / 描述下方的装饰线 ---------- */
  function drawLineLayer(ctx, L) {
    var w = Math.max(4, Number(L.w) || 0);
    var thick = Math.max(0.5, Math.min(80, L.thick === undefined ? 3 : Number(L.thick)));
    var glow = Math.max(0, Math.min(80, L.glow === undefined ? 8 : Number(L.glow)));
    var hex = L.hex || '#3f8cff';
    var hex2 = L.hex2 || '#ffffff';
    var style = L.style || 'solid';
    var x = Number(L.x) || 0;
    var y = Number(L.y) || 0;
    var half = w / 2;
    var lx = x - half;
    var rx = x + half;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    function seg(x1, x2, lw, color, oy) {
      if (x2 < x1) { var t = x1; x1 = x2; x2 = t; }
      if (x2 - x1 < 0.01) return;
      ctx.beginPath();
      ctx.moveTo(x1, y + (oy || 0));
      ctx.lineTo(x2, y + (oy || 0));
      ctx.lineWidth = lw;
      ctx.strokeStyle = color;
      ctx.stroke();
    }

    function dot(cx, r, color) {
      ctx.beginPath();
      ctx.arc(cx, y, Math.max(0.5, r), 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    }

    if (style === 'gradient') {
      var gg = ctx.createLinearGradient(lx, 0, rx, 0);
      gg.addColorStop(0, hex);
      gg.addColorStop(1, hex2);
      seg(lx, rx, thick, gg);
    } else if (style === 'taper') {
      var gt = ctx.createLinearGradient(lx, 0, rx, 0);
      gt.addColorStop(0, cssColor(hex, 0));
      gt.addColorStop(0.5, hex);
      gt.addColorStop(1, cssColor(hex, 0));
      seg(lx, rx, thick, gt);
    } else if (style === 'double') {
      var dlw = Math.max(1, thick * 0.45);
      var dgap = Math.max(2.5, thick * 0.95);
      seg(lx, rx, dlw, hex, -dgap);
      seg(lx, rx, dlw, hex2, dgap);
    } else if (style === 'dashed') {
      ctx.setLineDash([Math.max(4, thick * 2.6), Math.max(3, thick * 1.8)]);
      seg(lx, rx, thick, hex);
      ctx.setLineDash([]);
    } else if (style === 'dotted') {
      ctx.setLineDash([Math.max(0.5, thick * 0.04), Math.max(3, thick * 2)]);
      seg(lx, rx, thick, hex);
      ctx.setLineDash([]);
    } else if (style === 'beads') {
      seg(lx, rx, Math.max(1, thick * 0.35), cssColor(hex, 0.5));
      ctx.setLineDash([Math.max(0.5, thick * 0.04), Math.max(4, thick * 2.2)]);
      ctx.lineWidth = thick * 0.9;
      ctx.strokeStyle = hex2;
      ctx.beginPath();
      ctx.moveTo(lx, y);
      ctx.lineTo(rx, y);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (style === 'glow') {
      ctx.shadowColor = hex;
      ctx.shadowBlur = glow * 2;
      seg(lx, rx, thick, hex);
      seg(lx, rx, thick, hex);
      ctx.shadowBlur = 0;
      seg(lx, rx, thick, hex);
    } else if (style === 'neon') {
      ctx.shadowColor = hex;
      ctx.shadowBlur = Math.max(4, glow * 2.3);
      seg(lx, rx, thick * 1.15, hex);
      seg(lx, rx, thick * 1.15, hex);
      ctx.shadowBlur = 0;
      seg(lx, rx, Math.max(1, thick * 0.42), hex2);
    } else if (style === 'fadeLeft' || style === 'fadeRight') {
      // 实线变种：一侧为实、向另一侧渐隐（与衬底的左实右隐 / 右实左隐一致）
      var gf = ctx.createLinearGradient(lx, 0, rx, 0);
      if (style === 'fadeLeft') {
        gf.addColorStop(0, hex);
        gf.addColorStop(0.6, hex);
        gf.addColorStop(1, cssColor(hex, 0));
      } else {
        gf.addColorStop(0, cssColor(hex, 0));
        gf.addColorStop(0.4, hex);
        gf.addColorStop(1, hex);
      }
      seg(lx, rx, thick, gf);
    } else if (style === 'fadedash') {
      // 渐隐虚线：虚线从左向右逐渐淡出
      ctx.setLineDash([Math.max(4, thick * 2.6), Math.max(3, thick * 1.8)]);
      var gd = ctx.createLinearGradient(lx, 0, rx, 0);
      gd.addColorStop(0, hex);
      gd.addColorStop(0.45, hex);
      gd.addColorStop(1, cssColor(hex, 0));
      seg(lx, rx, thick, gd);
      ctx.setLineDash([]);
    } else if (style === 'rainbow') {
      // 虹彩：与边框一致，以主色色相为起点沿线条展开一圈彩虹渐变 + 同色柔光 + 内缘细高光
      var lineHue = hexHue(hex);
      var lineRainbow = function () {
        var lg2 = ctx.createLinearGradient(lx, 0, rx, 0);
        for (var rk = 0; rk <= 7; rk++) {
          lg2.addColorStop(rk / 7, hslCss(lineHue + rk * (360 / 7), 0.92, 0.63));
        }
        return lg2;
      };
      if (glow > 0) {
        ctx.save();
        ctx.filter = 'blur(' + Math.max(1.5, Math.min(18, glow * 0.6)) + 'px)';
        seg(lx, rx, thick, lineRainbow());
        ctx.restore();
      }
      seg(lx, rx, thick, lineRainbow());
      ctx.beginPath();
      ctx.moveTo(lx, y);
      ctx.lineTo(rx, y);
      ctx.lineWidth = Math.max(1, thick * 0.24);
      ctx.strokeStyle = 'rgba(255,255,255,.38)';
      ctx.stroke();
    } else if (style === 'star') {
      var sr = Math.min(Math.max(thick * 2.5, 7), w * 0.22, 17);
      var sgap = sr * 0.95 + thick * 0.5;
      seg(lx, x - sgap, thick, hex);
      seg(x + sgap, rx, thick, hex);
      star4(ctx, x, y, sr, hex2, hex, Math.max(1, thick * 0.2));
    } else if (style === 'dots') {
      var dgap2 = Math.max(thick * 2.1, 7);
      seg(lx, x - dgap2 * 1.5, thick, hex);
      seg(x + dgap2 * 1.5, rx, thick, hex);
      dot(x, Math.max(thick * 1.35, 3.2), hex2);
      dot(x - dgap2, Math.max(thick * 0.68, 1.8), hex);
      dot(x + dgap2, Math.max(thick * 0.68, 1.8), hex);
    } else if (style === 'ends') {
      var er = Math.min(Math.max(thick * 1.5, 4), w * 0.2, 11);
      seg(lx + er * 1.25, rx - er * 1.25, thick, hex);
      diamond(ctx, lx + er, y, er, hex2, hex, Math.max(1, thick * 0.22));
      diamond(ctx, rx - er, y, er, hex2, hex, Math.max(1, thick * 0.22));
    } else if (style === 'wave') {
      var amp = Math.max(1.6, Math.min(thick * 1.6, 10));
      var baseP = Math.max(amp * 5.5, 16);
      var cycles = Math.max(2, Math.round(w / baseP));
      var period = w / cycles;
      var steps = Math.max(8, Math.round(w / 3));
      ctx.beginPath();
      for (var i = 0; i <= steps; i++) {
        var px = lx + (w * i) / steps;
        var py = y + Math.sin(((px - lx) / period) * Math.PI * 2) * amp;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.lineWidth = thick;
      ctx.strokeStyle = hex;
      ctx.stroke();
    } else if (style === 'hooks') {
      var up = Math.max(thick * 2.2, 6);
      seg(lx, rx, thick, hex);
      ctx.beginPath();
      ctx.moveTo(lx, y);
      ctx.lineTo(lx, y - up);
      ctx.moveTo(rx, y);
      ctx.lineTo(rx, y - up);
      ctx.lineWidth = thick;
      ctx.strokeStyle = hex;
      ctx.stroke();
    } else {
      seg(lx, rx, thick, hex);
    }

    ctx.restore();
  }

  /* 属性面板里的线条样式小样（正方形，160×160 像素） */
  R.drawLineSample = function (canvas, style, hex, hex2) {
    canvas.width = 160;
    canvas.height = 160;
    var c = canvas.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.save();
    c.scale(2, 2);
    drawLineLayer(c, {
      type: 'line',
      style: style,
      x: 40,
      y: 40,
      w: 54,
      thick: 3.2,
      glow: 5,
      hex: hex || '#3f8cff',
      hex2: hex2 || '#ffffff'
    });
    c.restore();
  };

  /* ---------- 衬底图层：文字背后的暗色 / 渐隐底板，保证白字在浅色背景上可读 ---------- */
  var snapCv = null;
  var softCv = null;

  function drawBackdropLayer(ctx, L) {
    var w = Math.max(4, Number(L.w) || 0);
    var h = Math.max(4, Number(L.h) || 0);
    var x = L.x - w / 2;
    var y = L.y - h / 2;
    var hex = L.hex || '#0a0b0f';
    var a = Math.max(0, Math.min(1, L.a === undefined ? 0.65 : Number(L.a)));
    var radius = Math.max(0, Math.min(Number(L.radius) || 0, w / 2, h / 2));
    var style = L.style || 'solid';
    var blurPx = Math.max(0, Math.min(80, L.blur === undefined ? 10 : Number(L.blur)));

    function shape() {
      ctx.beginPath();
      if (radius > 0.01) roundRect(ctx, x, y, w, h, radius);
      else ctx.rect(x, y, w, h);
    }

    ctx.save();
    if (style === 'glass') {
      // 毛玻璃：把当前已合成的下方内容模糊后裁切进底板，再叠一层底色
      var b = Math.max(1, blurPx);
      shape();
      ctx.save();
      ctx.clip();
      var cw = ctx.canvas.width;
      var ch = ctx.canvas.height;
      if (!snapCv) snapCv = document.createElement('canvas');
      if (snapCv.width !== cw || snapCv.height !== ch) {
        snapCv.width = cw;
        snapCv.height = ch;
      }
      var sc = snapCv.getContext('2d');
      sc.setTransform(1, 0, 0, 1, 0, 0);
      sc.clearRect(0, 0, cw, ch);
      sc.filter = 'blur(' + b + 'px)';
      sc.drawImage(ctx.canvas, 0, 0);
      sc.filter = 'none';
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(snapCv, 0, 0);
      ctx.restore();
      ctx.fillStyle = cssColor(hex, a);
      ctx.fillRect(x, y, w, h);
      ctx.restore();
      ctx.restore();
      return;
    }

    if (style === 'soft') {
      // 柔边：圆角底板先画到临时画布，再整体模糊后贴回，得到边缘羽化的暗底
      var sb = Math.max(1, blurPx);
      var padS = Math.ceil(sb * 2 + 4);
      var tw = Math.ceil(w + padS * 2);
      var th = Math.ceil(h + padS * 2);
      if (!softCv) softCv = document.createElement('canvas');
      if (softCv.width !== tw || softCv.height !== th) {
        softCv.width = tw;
        softCv.height = th;
      }
      var tc = softCv.getContext('2d');
      tc.setTransform(1, 0, 0, 1, 0, 0);
      tc.clearRect(0, 0, tw, th);
      tc.fillStyle = cssColor(hex, a);
      tc.beginPath();
      if (radius > 0.01) roundRect(tc, padS, padS, w, h, radius);
      else tc.rect(padS, padS, w, h);
      tc.fill();
      ctx.filter = 'blur(' + sb + 'px)';
      ctx.drawImage(softCv, x - padS, y - padS, tw, th);
      ctx.filter = 'none';
      ctx.restore();
      ctx.restore();
      return;
    }

    if (style === 'radial') {
      ctx.save();
      ctx.translate(L.x, L.y);
      ctx.scale(w / 2, h / 2);
      var rg = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      rg.addColorStop(0, cssColor(hex, a));
      rg.addColorStop(0.55, cssColor(hex, a * 0.82));
      rg.addColorStop(1, cssColor(hex, 0));
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(0, 0, 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.restore();
      return;
    }

    var g = null;
    if (style === 'fade') {
      g = ctx.createLinearGradient(x, 0, x + w, 0);
      g.addColorStop(0, cssColor(hex, 0));
      g.addColorStop(0.18, cssColor(hex, a));
      g.addColorStop(0.82, cssColor(hex, a));
      g.addColorStop(1, cssColor(hex, 0));
    } else if (style === 'left') {
      g = ctx.createLinearGradient(x, 0, x + w, 0);
      g.addColorStop(0, cssColor(hex, a));
      g.addColorStop(0.6, cssColor(hex, a * 0.9));
      g.addColorStop(1, cssColor(hex, 0));
    } else if (style === 'right') {
      g = ctx.createLinearGradient(x, 0, x + w, 0);
      g.addColorStop(0, cssColor(hex, 0));
      g.addColorStop(0.4, cssColor(hex, a * 0.9));
      g.addColorStop(1, cssColor(hex, a));
    } else if (style === 'down') {
      g = ctx.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, cssColor(hex, a));
      g.addColorStop(0.55, cssColor(hex, a * 0.9));
      g.addColorStop(1, cssColor(hex, 0));
    } else if (style === 'up') {
      g = ctx.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, cssColor(hex, 0));
      g.addColorStop(0.45, cssColor(hex, a * 0.9));
      g.addColorStop(1, cssColor(hex, a));
    }
    shape();
    ctx.fillStyle = g || cssColor(hex, a);
    ctx.fill();
    ctx.restore();
  }

  /* 属性面板里的衬底样式小样（放在亮色假背景上，方便看清暗色底板） */
  R.drawBackdropSample = function (canvas, style, hex, a) {
    canvas.width = 160;
    canvas.height = 160;
    var c = canvas.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, canvas.width, canvas.height);
    // 亮色假背景 + 几个圆形色块，模拟复杂底图
    var bg = c.createLinearGradient(0, 0, 160, 160);
    bg.addColorStop(0, '#f0f3f8');
    bg.addColorStop(1, '#9fb4d6');
    c.fillStyle = bg;
    c.fillRect(0, 0, 160, 160);
    c.fillStyle = '#ffd27a';
    c.beginPath();
    c.arc(120, 34, 26, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#ff8d7a';
    c.beginPath();
    c.arc(38, 128, 24, 0, Math.PI * 2);
    c.fill();
    c.save();
    c.scale(2, 2);
    drawBackdropLayer(c, {
      type: 'backdrop',
      style: style,
      x: 40,
      y: 40,
      w: 56,
      h: 28,
      radius: 8,
      a: a === undefined ? 0.65 : a,
      blur: 6,
      hex: hex || '#0a0b0f'
    });
    c.restore();
  };

  /* ---------- 单个图层 ---------- */
  /* ---------- 文字图层 ---------- */
  function drawTextLayer(ctx, L) {
    var m = textMetrics(L);
    var align = L.align === 'left' ? 'left' : L.align === 'right' ? 'right' : 'center';
    ctx.save();
    ctx.translate(L.x, L.y);
    ctx.rotate(((L.rot || 0) * Math.PI) / 180);
    ctx.font = textFontOf(L, m.size);
    ctx.textBaseline = 'middle';
    ctx.textAlign = align;
    var totalH = m.lineH * m.lines.length;
    var startY = -totalH / 2 + m.lineH / 2;
    var x = align === 'left' ? -m.w / 2 : align === 'right' ? m.w / 2 : 0;
    var sw = Math.max(0, Number(L.strokeW) || 0);
    if (L.stroke && sw > 0) {
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.strokeStyle = cssColor(L.strokeColor || '#000000', 1);
      ctx.lineWidth = sw;
      for (var si = 0; si < m.lines.length; si++) {
        ctx.strokeText(m.lines[si], x, startY + si * m.lineH);
      }
    }
    ctx.fillStyle = cssColor(L.color || '#ffffff', 1);
    for (var i = 0; i < m.lines.length; i++) {
      ctx.fillText(m.lines[i], x, startY + i * m.lineH);
    }
    ctx.restore();
  }

  function drawLayer(ctx, L, doc, opts) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, L.opacity));
    ctx.globalCompositeOperation = BLEND_MAP[L.blend] || 'source-over';
    if (L.type === 'solid') {
      ctx.fillStyle = cssColor(L.hex, L.a);
      ctx.fillRect(0, 0, doc.w, doc.h);
    } else if (L.type === 'gradient') {
      ctx.fillStyle = gradientOf(ctx, L);
      ctx.fillRect(0, 0, doc.w, doc.h);
    } else if (L.type === 'image') {
      drawImageLayer(ctx, L, doc);
    } else if (L.type === 'border') {
      // 导出背景时，贴合图标的边框向内补画 1px（缩在图标下方），避免程序缩放取整产生漏光缝隙
      var lip = (opts && opts.borderInset > 0 && M.borderFitsIcon(L, doc)) ? (Number(opts.borderInset) || 0) : 0;
      drawBorderLayer(ctx, L, lip);
    } else if (L.type === 'line') {
      drawLineLayer(ctx, L);
    } else if (L.type === 'backdrop') {
      drawBackdropLayer(ctx, L);
    } else if (L.type === 'text') {
      drawTextLayer(ctx, L);
    }
    ctx.restore();
  }

  // 把若干图片图层按当前层叠顺序合成为一张透明画布，并按非透明像素裁切；无可见内容返回 null
  R.flattenImageLayers = function (layers, doc) {
    var full = makeCanvas(doc.w, doc.h);
    var fctx = full.getContext('2d');
    fctx.setTransform(1, 0, 0, 1, 0, 0);
    fctx.clearRect(0, 0, doc.w, doc.h);
    for (var i = 0; i < layers.length; i++) {
      if (layers[i] && layers[i].visible) drawLayer(fctx, layers[i], doc);
    }
    var W = doc.w;
    var H = doc.h;
    var data = fctx.getImageData(0, 0, W, H).data;
    var minX = W;
    var minY = H;
    var maxX = -1;
    var maxY = -1;
    for (var y = 0; y < H; y++) {
      var row = y * W * 4;
      for (var x = 0; x < W; x++) {
        if (data[row + x * 4 + 3] > 0) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < minX || maxY < minY) return null;
    var bw = maxX - minX + 1;
    var bh = maxY - minY + 1;
    var out = makeCanvas(bw, bh);
    out.getContext('2d').drawImage(full, minX, minY, bw, bh, 0, 0, bw, bh);
    return { canvas: out, x: minX, y: minY, w: bw, h: bh };
  };

  /* ---------- 合成 ---------- */
  function build(slot, doc, opts) {
    var cv = makeCanvas(doc.w, doc.h);
    var ctx = cv.getContext('2d');
    ctx.fillStyle = doc.bg;
    ctx.fillRect(0, 0, doc.w, doc.h);
    // 数组末尾 = 图层列表最上面 = 最后绘制，与 PS 的层叠关系一致
    var layers = slot.layers;
    for (var i = 0; i < layers.length; i++) {
      if (layers[i].visible) drawLayer(ctx, layers[i], doc, opts);
    }
    return cv;
  }

  function slotKey(slot, doc) {
    return doc.w + 'x' + doc.h + '|' + doc.bg + '|' + JSON.stringify(slot.layers);
  }

  R.compose = function (slot, doc, fresh) {
    doc = doc || M.doc();
    var cd = slot ? M.canvasDoc(slot, doc) : doc;
    if (!slot) return makeCanvas(cd.w, cd.h);
    if (fresh) return build(slot, cd);
    var key = slotKey(slot, cd);
    var ent = cacheMap.get(slot.id);
    if (ent && ent.key === key) return ent.canvas;
    var cv = build(slot, cd);
    cacheMap.set(slot.id, { key: key, canvas: cv });
    if (cacheMap.size > 8) cacheMap.delete(cacheMap.keys().next().value);
    return cv;
  };

  R.EXPORT_BORDER_INSET = 2;

  // 导出背景专用：贴合图标的边框自动向内多画 2px 藏在图标下方，覆盖 100%~200% 系统缩放的取整偏移、避免漏光
  R.composeExport = function (slot, doc) {
    doc = doc || M.doc();
    var cd = slot ? M.canvasDoc(slot, doc) : doc;
    if (!slot) return makeCanvas(cd.w, cd.h);
    return build(slot, cd, { borderInset: R.EXPORT_BORDER_INSET });
  };

  R.invalidate = function () {
    cacheMap.clear();
  };

  /* ---------- 缩略图 ---------- */
  R.drawThumb = function (canvas, slot, doc, withPreview, withEdge) {
    doc = doc || M.doc();
    var cd = slot ? M.canvasDoc(slot, doc) : doc;
    var src = withPreview ? R.buildNotice(cd, slot, null) : R.compose(slot, cd);
    if (withEdge) {
      var er = M.cornerRadius ? M.cornerRadius(cd) : 0;
      src = R.addEdgeLine(R.roundCorners(src, er), er);
    }
    var w = canvas.clientWidth || 104;
    var h = Math.max(8, Math.round(w * (cd.h / cd.w)));
    var dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.height = h + 'px';
    var ctx = canvas.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingQuality = 'high';
    var tr = M.cornerRadius ? M.cornerRadius(cd) * (w / cd.w) : 0;
    if (tr > 0) {
      ctx.beginPath();
      roundRect(ctx, 0, 0, w, h, tr);
      ctx.clip();
    }
    ctx.drawImage(src, 0, 0, w, h);
  };

  /* ---------- 视图绘制（画布坐标 = 文档坐标，缩放由 transform 承担） ---------- */
  var viewEl = null;

  function view() {
    if (!viewEl) viewEl = document.getElementById('view');
    return viewEl;
  }

  R.setViewCanvas = function (el) {
    viewEl = el;
  };

  R.paint = function () {
    var doc = M.doc();
    var slot = M.slot();
    var cv = view();
    if (!doc || !cv) return;
    var cd = slot ? M.canvasDoc(slot, doc) : doc;

    var stage = cv.parentNode;
    var dpr = window.devicePixelRatio || 1;
    var W = Math.max(1, stage.clientWidth);
    var H = Math.max(1, stage.clientHeight);

    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
    }

    var ctx = cv.getContext('2d');
    // 按设备像素整幅清屏：小数 DPR（如 125%）下若按 CSS 尺寸清屏会漏掉右/下边缘半个像素，
    // 残留上一帧的图片边缘，表现为画布右侧一条竖向残影
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingQuality = 'high';

    var v = M.state.view;
    ctx.save();
    ctx.translate(v.x, v.y);
    ctx.scale(v.scale, v.scale);

    // 通知窗口本身为圆角，画布按同样圆角裁切显示（导出仍为完整矩形）
    var radius = M.cornerRadius ? M.cornerRadius(cd) : 0;
    ctx.save();
    if (radius > 0) {
      ctx.beginPath();
      roundRect(ctx, 0, 0, cd.w, cd.h, radius);
      ctx.clip();
    }

    if (slot) {
      ctx.drawImage(R.compose(slot, cd), 0, 0, cd.w, cd.h);
    } else {
      ctx.fillStyle = cd.bg;
      ctx.fillRect(0, 0, cd.w, cd.h);
    }

    // 参考图（实机截图），仅用于对齐，不参与导出
    var ov = doc.overlay;
    var ovRec = ov && M.imgOf(ov.srcId);
    if (ov && ov.visible && ovRec) {
      ctx.save();
      ctx.globalAlpha = ov.alpha;
      ctx.drawImage(ovRec.el, 0, 0, cd.w, cd.h);
      ctx.restore();
    }

    if (M.state.view.preview) drawPreview(ctx, cd, slot, v.scale);
    ctx.restore();
    if (M.state.view.guides) drawGuides(ctx, cd, v.scale);
    drawSelection(ctx, slot, v.scale);
    if (M.state.snap) drawSnapLines(ctx, M.state.snap, cd, v.scale);

    ctx.setLineDash([]);
    ctx.lineWidth = 1 / v.scale;
    ctx.strokeStyle = 'rgba(255,255,255,.26)';
    if (radius > 0) {
      ctx.beginPath();
      roundRect(ctx, 0, 0, cd.w, cd.h, radius);
      ctx.stroke();
    } else {
      ctx.strokeRect(0, 0, cd.w, cd.h);
    }

    ctx.restore();
  };

  function drawGuides(ctx, doc, scale) {
    var g = M.GUIDES[doc.tplId];
    if (!g) return;   // 主题海报没有通知参考线
    ctx.save();
    ctx.lineWidth = 1 / scale;
    ctx.setLineDash([5 / scale, 4 / scale]);
    ctx.strokeStyle = 'rgba(255, 208, 64, .75)';
    ctx.fillStyle = 'rgba(255, 208, 64, .055)';

    var ic = g.icon;
    ctx.fillRect(ic.x, ic.y, ic.w, ic.h);
    if (ic.round) {
      ctx.beginPath();
      ctx.arc(ic.x + ic.w / 2, ic.y + ic.h / 2, Math.min(ic.w, ic.h) / 2, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeRect(ic.x, ic.y, ic.w, ic.h);

    for (var i = 0; i < g.rows.length; i++) {
      var r = g.rows[i];
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.strokeRect(r.x, r.y, r.w, r.h);
    }

    ctx.setLineDash([]);
    ctx.font = (12 / scale) + 'px "Segoe UI", "Microsoft YaHei", sans-serif';
    ctx.fillStyle = 'rgba(255, 216, 96, .95)';
    ctx.textBaseline = 'bottom';
    ctx.fillText(ic.label || '图标', ic.x + 2 / scale, ic.y - 5 / scale);
    for (var j = 0; j < g.rows.length; j++) {
      var rr = g.rows[j];
      ctx.fillText(rr.label || '', rr.x + 2 / scale, rr.y - 4 / scale);
    }
    ctx.restore();
  }

  /* ---------- 通知预览：按程序实际文案与字体绘制，仅屏幕显示、不导出；海报「通知图」复用文字部分 ---------- */
  function drawPreviewRows(ctx, doc, rows) {
    var g = M.GUIDES[doc.tplId];
    if (!g || !rows) return;
    for (var i = 0; i < rows.length; i++) {
      var item = rows[i];
      var box = g.rows[item.row];
      if (!box) continue;
      var fs = item.size * 3;
      var color = item.tone === 'desc' ? M.PREVIEW.descColor : M.PREVIEW.titleColor;
      var cy = box.y + box.h / 2;
      var x = box.x;

      if (item.glyph) {
        // 与实机截图对齐：标题图标为 60×60（20px 逻辑）原图，高度等于参考线标题行高，
        // 顶端 / 底端刚好贴合参考线行的上下边界，不会超出参考线
        var gs = box.h;
        var grec = previewGlyphRec(item.glyph);
        if (grec && grec.loaded && grec.el && grec.el.naturalWidth) {
          // 使用主程序原图（奖杯 / 铃铛），更接近实机通知的标题图标效果；
          // 奖杯原图顶部有透明留白，视觉上略偏下，上移 3 画布像素后仍完全在参考线内
          var gTop = cy - gs / 2;
          if (item.glyph === 'trophy') gTop -= 3;
          ctx.drawImage(grec.el, x, gTop, gs, gs);
        } else {
          drawGlyph(ctx, item.glyph, x, cy - gs / 2, gs, color);
        }
        x += gs + fs * 0.3;
      }
      if (item.dot) {
        var dr = fs * 0.26;
        ctx.beginPath();
        ctx.arc(x + dr, cy - fs * 0.07, dr, 0, Math.PI * 2);
        ctx.fillStyle = M.PREVIEW.dotColor;
        ctx.fill();
        x += dr * 2 + fs * 0.3;
      }

      ctx.font = (item.bold ? '700 ' : '400 ') + fs + 'px "Microsoft YaHei", "PingFang SC", sans-serif';
      ctx.fillStyle = color;
      // Canvas 的 middle 基线会让中文墨迹偏上约 3px，这里补偿到与程序实机文字位置一致
      ctx.fillText(item.text, x, cy + fs * 0.095);
    }
  }

  function drawPreview(ctx, doc, slot, scale) {
    var rows = M.previewRows(doc.tplId, slot && slot.key);
    var g = M.GUIDES[doc.tplId];
    if (!rows || !g) return;
    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';

    // 图标位：成就通知优先使用「配置成就」上传的图标，否则用占位图标；启动通知为圆形
    if (g.icon) drawNoticeIcon(ctx, g.icon, slot && slot.key);
    drawPreviewRows(ctx, doc, rows);
    ctx.restore();
  }

  // 通知成品图（背景图层 + 预览图标与文字）：海报「通知图」与选择弹窗缩略图使用
  R.buildNotice = function (doc, slot, texts, iconSrc) {
    doc = M.canvasDoc(slot, doc || M.doc());
    var cv = build(slot, doc);
    var rows = M.previewRows(doc.tplId, slot && slot.key, texts);
    var g = M.GUIDES[doc.tplId];
    if (rows && g) {
      var ctx = cv.getContext('2d');
      ctx.save();
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      if (g.icon) drawNoticeIcon(ctx, g.icon, slot && slot.key, iconSrc);
      drawPreviewRows(ctx, doc, rows);
      ctx.restore();
    }
    return cv;
  };

  // 复制画布并裁成圆角（通知窗口同款圆角，四角透明）
  R.roundCorners = function (src, r) {
    var out = makeCanvas(src.width, src.height);
    var c = out.getContext('2d');
    c.drawImage(src, 0, 0);
    if (r > 0) {
      c.globalCompositeOperation = 'destination-in';
      c.beginPath();
      roundRect(c, 0, 0, src.width, src.height, r);
      c.fillStyle = '#000';
      c.fill();
      c.globalCompositeOperation = 'source-over';
    }
    return out;
  };

  // 给通知图描一圈与画布边缘一致的浅色细线（圆角跟随通知窗口）
  R.addEdgeLine = function (src, radius) {
    var out = makeCanvas(src.width, src.height);
    var ctx = out.getContext('2d');
    ctx.drawImage(src, 0, 0);
    var r = Math.max(0, Number(radius) || 0);
    var lw = 4;
    var inset = lw / 2;
    ctx.save();
    ctx.lineWidth = lw;
    ctx.strokeStyle = 'rgba(255,255,255,.26)';
    ctx.beginPath();
    roundRect(ctx, inset, inset, Math.max(0, src.width - lw), Math.max(0, src.height - lw),
      Math.max(0, r - inset));
    ctx.stroke();
    ctx.restore();
    return out;
  };

  /* 通知图标位：优先用该通知图层单独设置的图标，其次用「配置成就」里对应槽位的图标，否则画 SNH 占位图标 */
  function drawNoticeIcon(ctx, ic, slotKey, iconOverride) {
    var rec = null;
    if (iconOverride) rec = M.imgOf(iconOverride);
    if (!rec || !rec.el) rec = M.achIconRec ? M.achIconRec(slotKey) : null;
    if (!rec || !rec.el) {
      drawIconPlaceholder(ctx, ic);
      return;
    }
    var size = Math.min(ic.w, ic.h);
    var cx = ic.x + ic.w / 2;
    var cy = ic.y + ic.h / 2;
    ctx.save();
    ctx.beginPath();
    if (ic.round) ctx.arc(cx, cy, size / 2, 0, Math.PI * 2);
    else ctx.rect(ic.x, ic.y, ic.w, ic.h);
    ctx.clip();
    var iw = rec.w || rec.el.width || 1;
    var ih = rec.h || rec.el.height || 1;
    var k = Math.max(ic.w / iw, ic.h / ih);
    var dw = iw * k;
    var dh = ih * k;
    ctx.drawImage(rec.el, cx - dw / 2, cy - dh / 2, dw, dh);
    ctx.restore();
  }

  /* 图标位占位图：方形直角 / 圆形，标识图像可被程序替换 */
  function drawIconPlaceholder(ctx, ic) {
    var size = Math.min(ic.w, ic.h);
    var cx = ic.x + ic.w / 2;
    var cy = ic.y + ic.h / 2;
    ctx.save();
    var grad = ctx.createLinearGradient(0, ic.y, 0, ic.y + ic.h);
    grad.addColorStop(0, '#3f6fd8');
    grad.addColorStop(1, '#6a49c8');
    ctx.fillStyle = grad;
    ctx.beginPath();
    if (ic.round) {
      ctx.arc(cx, cy, size / 2, 0, Math.PI * 2);
    } else {
      ctx.rect(ic.x, ic.y, ic.w, ic.h);
    }
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.22)';
    ctx.lineWidth = Math.max(1.5, size * 0.008);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.92)';
    ctx.font = '700 ' + (size * 0.26) + 'px "Segoe UI", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SNH', cx, cy + size * 0.01);
    ctx.restore();
  }

  function roundRect(ctx, x, y, w, h, r) {
    var rr = Math.min(r, w / 2, h / 2);
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    ctx.lineTo(x + rr, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
    ctx.lineTo(x, y + rr);
    ctx.quadraticCurveTo(x, y, x + rr, y);
    ctx.closePath();
  }

  /* 奖杯 / 铃铛线性图标：在 0~1 单位盒内绘制后按 size 缩放 */
  function drawGlyph(ctx, kind, x, y, size, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 0.055;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    if (kind === 'trophy') {
      // 杯身：上宽下收，圆底
      ctx.beginPath();
      ctx.moveTo(0.24, 0.1);
      ctx.lineTo(0.76, 0.1);
      ctx.lineTo(0.76, 0.32);
      ctx.bezierCurveTo(0.76, 0.52, 0.65, 0.63, 0.5, 0.63);
      ctx.bezierCurveTo(0.35, 0.63, 0.24, 0.52, 0.24, 0.32);
      ctx.closePath();
      ctx.stroke();
      // 杯口
      ctx.beginPath();
      ctx.moveTo(0.24, 0.22);
      ctx.lineTo(0.76, 0.22);
      ctx.stroke();
      // 左右把手
      ctx.beginPath();
      ctx.arc(0.24, 0.26, 0.13, Math.PI * 0.5, Math.PI * 1.5, false);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0.76, 0.26, 0.13, -Math.PI * 0.5, Math.PI * 0.5, false);
      ctx.stroke();
      // 杯柱
      ctx.beginPath();
      ctx.moveTo(0.5, 0.63);
      ctx.lineTo(0.5, 0.76);
      ctx.stroke();
      // 梯形底座
      ctx.beginPath();
      ctx.moveTo(0.36, 0.76);
      ctx.lineTo(0.64, 0.76);
      ctx.lineTo(0.69, 0.87);
      ctx.lineTo(0.31, 0.87);
      ctx.closePath();
      ctx.stroke();
    } else if (kind === 'bell') {
      ctx.beginPath();
      ctx.moveTo(0.5, 0.06);
      ctx.bezierCurveTo(0.28, 0.06, 0.26, 0.3, 0.2, 0.5);
      ctx.lineTo(0.14, 0.62);
      ctx.lineTo(0.86, 0.62);
      ctx.lineTo(0.8, 0.5);
      ctx.bezierCurveTo(0.74, 0.3, 0.72, 0.06, 0.5, 0.06);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0.5, 0.62);
      ctx.lineTo(0.5, 0.67);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0.5, 0.75, 0.1, 0, Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0.5, 0.03, 0.045, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /* 吸附提示线：与 PS 一致的洋红对齐线 */
  function drawSnapLines(ctx, snap, doc, scale) {
    var k = 1 / (scale || 1);
    ctx.save();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#ff2d95';
    ctx.lineWidth = 1.2 * k;
    ctx.lineCap = 'butt';
    for (var i = 0; i < snap.v.length; i++) {
      ctx.beginPath();
      ctx.moveTo(snap.v[i], -14 * k);
      ctx.lineTo(snap.v[i], doc.h + 14 * k);
      ctx.stroke();
    }
    for (var j = 0; j < snap.h.length; j++) {
      ctx.beginPath();
      ctx.moveTo(-14 * k, snap.h[j]);
      ctx.lineTo(doc.w + 14 * k, snap.h[j]);
      ctx.stroke();
    }
    ctx.restore();
  }

  /* ---------- 选中框与变换手柄 ---------- */
  var HANDLE_DEF = [
    ['nw', -1, -1], ['n', 0, -1], ['ne', 1, -1], ['e', 1, 0],
    ['se', 1, 1], ['s', 0, 1], ['sw', -1, 1], ['w', -1, 0]
  ];

  // 返回文档坐标下的手柄位置
  R.handlePoints = function (layer, scale) {
    if (layer.type === 'line') {
      var lw = Math.max(4, Number(layer.w) || 0);
      return {
        w: { x: layer.x - lw / 2, y: layer.y },
        e: { x: layer.x + lw / 2, y: layer.y }
      };
    }
    var w;
    var h;
    var rotDeg;
    if (layer.type === 'text') {
      var tmH = textMetrics(layer);
      w = tmH.w;
      h = tmH.h;
      rotDeg = layer.rot || 0;
    } else if (layer.type === 'border' || layer.type === 'backdrop') {
      w = Math.max(4, Number(layer.w) || 0);
      h = Math.max(4, Number(layer.h) || 0);
      rotDeg = 0;
    } else {
      var rec = M.imgOf(layer.srcId);
      if (!rec) return null;
      w = rec.w * layer.sx;
      h = rec.h * layer.sy;
      rotDeg = layer.rot || 0;
    }
    var rad = (rotDeg * Math.PI) / 180;
    var cos = Math.cos(rad);
    var sin = Math.sin(rad);

    function to(lx, ly) {
      return {
        x: layer.x + lx * cos - ly * sin,
        y: layer.y + lx * sin + ly * cos
      };
    }

    var pts = {};
    for (var i = 0; i < HANDLE_DEF.length; i++) {
      var d = HANDLE_DEF[i];
      pts[d[0]] = to((d[1] * w) / 2, (d[2] * h) / 2);
    }
    pts.rot = to(0, -h / 2 - 26 / (scale || 1));
    pts.rotBase = to(0, -h / 2);
    return pts;
  };

  /* ---------- 多选：整体包围框与手柄 ---------- */
  function groupMembers(layers) {
    var out = [];
    if (!layers) return out;
    for (var i = 0; i < layers.length; i++) {
      var L = layers[i];
      if (!L.visible || L.locked) continue;
      if (L.type === 'image' || L.type === 'border' || L.type === 'backdrop' || L.type === 'line' || L.type === 'text') out.push(L);
    }
    return out;
  }

  R.groupBounds = function (layers) {
    var mem = groupMembers(layers);
    var x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    for (var i = 0; i < mem.length; i++) {
      var b = R.layerBBox(mem[i]);
      if (!b) continue;
      if (b.x < x1) x1 = b.x;
      if (b.y < y1) y1 = b.y;
      if (b.x + b.w > x2) x2 = b.x + b.w;
      if (b.y + b.h > y2) y2 = b.y + b.h;
    }
    if (!(x2 > x1) || !(y2 > y1)) return null;
    return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
  };

  R.groupRotatable = function (layers) {
    var mem = groupMembers(layers);
    if (mem.length < 2) return false;
    for (var i = 0; i < mem.length; i++) {
      if (mem[i].type !== 'image' && mem[i].type !== 'text') return false;
    }
    return true;
  };

  R.groupHandlePoints = function (bbox, scale, withRot) {
    if (!bbox) return null;
    var x = bbox.x, y = bbox.y, w = bbox.w, h = bbox.h;
    var pts = {
      nw: { x: x, y: y }, n: { x: x + w / 2, y: y }, ne: { x: x + w, y: y },
      e: { x: x + w, y: y + h / 2 }, se: { x: x + w, y: y + h },
      s: { x: x + w / 2, y: y + h }, sw: { x: x, y: y + h }, w: { x: x, y: y + h / 2 }
    };
    if (withRot) {
      pts.rotBase = { x: x + w / 2, y: y };
      pts.rot = { x: x + w / 2, y: y - 28 / (scale || 1) };
    }
    return pts;
  };

  R.hitGroupHandle = function (layers, scale, p, tolPx) {
    var mem = groupMembers(layers);
    if (mem.length < 2) return null;
    var bb = R.groupBounds(layers);
    if (!bb) return null;
    var withRot = R.groupRotatable(layers);
    var pts = R.groupHandlePoints(bb, scale, withRot);
    var tol = (tolPx || 9) / (scale || 1);
    var names = withRot ? ['rot', 'nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'] : ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
    for (var i = 0; i < names.length; i++) {
      var q = pts[names[i]];
      if (q && Math.abs(q.x - p.x) <= tol && Math.abs(q.y - p.y) <= tol) return names[i];
    }
    return null;
  };

  function drawSelection(ctx, slot, scale) {
    if (R.hideSelection) return;
    var L = M.layer();
    if (!L || !slot) return;
    var k = 1 / (scale || 1);

    ctx.save();
    ctx.setLineDash([]);

    // 多选：逐个图层淡框 + 整体外框与变换手柄
    var selected = M.selectedLayers ? M.selectedLayers() : [];
    if (selected.length > 1) {
      for (var mi = 0; mi < selected.length; mi++) {
        var mL = selected[mi];
        if (!mL.visible) continue;
        var mLb = R.layerBBox(mL);
        if (!mLb && mL.type === 'solid') {
          var dMs = M.doc();
          mLb = { x: 0, y: 0, w: dMs.w, h: dMs.h };
        }
        if (!mLb) continue;
        ctx.save();
        ctx.setLineDash(mL.locked ? [5 * k, 4 * k] : [3 * k, 3 * k]);
        ctx.strokeStyle = mL.locked ? 'rgba(255, 176, 32, .9)' : 'rgba(91, 157, 255, .42)';
        ctx.lineWidth = 1.2 * k;
        ctx.strokeRect(mLb.x, mLb.y, mLb.w, mLb.h);
        ctx.restore();
      }
      var gbb = R.groupBounds(selected);
      if (gbb) {
        var withRot = R.groupRotatable(selected);
        var gpts = R.groupHandlePoints(gbb, scale, withRot);
        ctx.strokeStyle = 'rgba(91, 157, 255, .95)';
        ctx.lineWidth = 1.4 * k;
        ctx.strokeRect(gbb.x, gbb.y, gbb.w, gbb.h);
        if (withRot) {
          ctx.beginPath();
          ctx.moveTo(gpts.rotBase.x, gpts.rotBase.y);
          ctx.lineTo(gpts.rot.x, gpts.rot.y);
          ctx.strokeStyle = 'rgba(91, 157, 255, .7)';
          ctx.lineWidth = 1 * k;
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(gpts.rot.x, gpts.rot.y, 4.5 * k, 0, Math.PI * 2);
          ctx.fillStyle = '#e8f1ff';
          ctx.fill();
          ctx.lineWidth = 1 * k;
          ctx.strokeStyle = '#4c7fc4';
          ctx.stroke();
        }
        var gnames = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
        for (var gi = 0; gi < gnames.length; gi++) {
          var gp = gpts[gnames[gi]];
          ctx.fillStyle = '#e8f1ff';
          ctx.strokeStyle = '#4c7fc4';
          ctx.lineWidth = 1 * k;
          ctx.beginPath();
          ctx.rect(gp.x - 4 * k, gp.y - 4 * k, 8 * k, 8 * k);
          ctx.fill();
          ctx.stroke();
        }
      }
      ctx.restore();
      return;
    }

    if (L.locked) {
      // 锁定图层：只显示琥珀色虚线框，不显示可操作的变换手柄
      var lbb = R.layerBBox(L);
      if (!lbb && L.type === 'solid') {
        var dL = M.doc();
        lbb = { x: 0, y: 0, w: dL.w, h: dL.h };
      }
      if (lbb) {
        ctx.setLineDash([5 * k, 4 * k]);
        ctx.strokeStyle = 'rgba(255, 176, 32, .9)';
        ctx.lineWidth = 1.4 * k;
        ctx.strokeRect(lbb.x, lbb.y, lbb.w, lbb.h);
        ctx.setLineDash([]);
      }
      ctx.restore();
      return;
    }

    if (L.type === 'image' || L.type === 'border' || L.type === 'backdrop' || L.type === 'text') {
      var pts = R.handlePoints(L, scale);
      if (!pts) { ctx.restore(); return; }

      ctx.beginPath();
      ctx.moveTo(pts.nw.x, pts.nw.y);
      ctx.lineTo(pts.ne.x, pts.ne.y);
      ctx.lineTo(pts.se.x, pts.se.y);
      ctx.lineTo(pts.sw.x, pts.sw.y);
      ctx.closePath();
      ctx.strokeStyle = 'rgba(91, 157, 255, .95)';
      ctx.lineWidth = 1.4 * k;
      ctx.stroke();

      if (L.type === 'image' || L.type === 'text') {
        ctx.beginPath();
        ctx.moveTo(pts.rotBase.x, pts.rotBase.y);
        ctx.lineTo(pts.rot.x, pts.rot.y);
        ctx.strokeStyle = 'rgba(91, 157, 255, .7)';
        ctx.lineWidth = 1 * k;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(pts.rot.x, pts.rot.y, 4.5 * k, 0, Math.PI * 2);
        ctx.fillStyle = '#e8f1ff';
        ctx.fill();
        ctx.lineWidth = 1 * k;
        ctx.strokeStyle = '#4c7fc4';
        ctx.stroke();
      }

      for (var i = 0; i < HANDLE_DEF.length; i++) {
        var p = pts[HANDLE_DEF[i][0]];
        ctx.fillStyle = '#e8f1ff';
        ctx.strokeStyle = '#4c7fc4';
        ctx.lineWidth = 1 * k;
        ctx.beginPath();
        ctx.rect(p.x - 4 * k, p.y - 4 * k, 8 * k, 8 * k);
        ctx.fill();
        ctx.stroke();
      }
    } else if (L.type === 'line') {
      var lwS = Math.max(4, Number(L.w) || 0);
      var padS = Math.max(4, (Number(L.thick) || 3) * 0.5 + 4);
      ctx.setLineDash([4 * k, 4 * k]);
      ctx.strokeStyle = 'rgba(91, 157, 255, .75)';
      ctx.lineWidth = 1.2 * k;
      ctx.strokeRect(L.x - lwS / 2, L.y - padS, lwS, padS * 2);
      ctx.setLineDash([]);
      var lEnds = [
        { x: L.x - lwS / 2, y: L.y },
        { x: L.x + lwS / 2, y: L.y }
      ];
      for (var le = 0; le < lEnds.length; le++) {
        ctx.fillStyle = '#e8f1ff';
        ctx.strokeStyle = '#4c7fc4';
        ctx.lineWidth = 1 * k;
        ctx.beginPath();
        ctx.rect(lEnds[le].x - 4 * k, lEnds[le].y - 4 * k, 8 * k, 8 * k);
        ctx.fill();
        ctx.stroke();
      }
    } else if (L.type === 'gradient') {
      var p1 = { x: L.x1, y: L.y1 };
      var p2 = { x: L.x2, y: L.y2 };

      ctx.beginPath();
      ctx.moveTo(p2.x, p2.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.setLineDash([4 * k, 4 * k]);
      ctx.strokeStyle = 'rgba(0,0,0,.7)';
      ctx.lineWidth = 2.6 * k;
      ctx.stroke();

      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.strokeStyle = 'rgba(255,255,255,.92)';
      ctx.lineWidth = 1.4 * k;
      ctx.stroke();

      var ends = [
        { p: p1, color: cssColor(L.c1.hex, Math.max(0.35, L.c1.a)) },
        { p: p2, color: cssColor(L.c2.hex, Math.max(0.35, L.c2.a)) }
      ];
      for (var j = 0; j < ends.length; j++) {
        ctx.beginPath();
        ctx.arc(ends[j].p.x, ends[j].p.y, 7 * k, 0, Math.PI * 2);
        ctx.fillStyle = ends[j].color;
        ctx.fill();
        ctx.lineWidth = 2 * k;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
      }

      if (L.mode === 'radial') {
        ctx.beginPath();
        ctx.arc(p1.x, p1.y, Math.max(4 * k, Math.hypot(p2.x - p1.x, p2.y - p1.y)), 0, Math.PI * 2);
        ctx.setLineDash([4 * k, 5 * k]);
        ctx.strokeStyle = 'rgba(255,255,255,.5)';
        ctx.lineWidth = 1 * k;
        ctx.stroke();
      }
    } else if (L.type === 'solid') {
      ctx.setLineDash([6 * k, 5 * k]);
      ctx.strokeStyle = 'rgba(91, 157, 255, .85)';
      ctx.lineWidth = 1.4 * k;
      var doc = M.activeCanvas();
      ctx.strokeRect(k, k, doc.w - 2 * k, doc.h - 2 * k);
    }

    ctx.restore();
  }

  /* ---------- 命中测试（全部用文档坐标） ---------- */
  R.pointInLayer = function (layer, p) {
    var rec = M.imgOf(layer.srcId);
    if (!rec) return false;
    var rad = -((layer.rot || 0) * Math.PI) / 180;
    var dx = p.x - layer.x;
    var dy = p.y - layer.y;
    var lx = dx * Math.cos(rad) - dy * Math.sin(rad);
    var ly = dx * Math.sin(rad) + dy * Math.cos(rad);
    return Math.abs(lx) <= (rec.w * layer.sx) / 2 && Math.abs(ly) <= (rec.h * layer.sy) / 2;
  };

  /* 边框只命中「框线」附近的一圈，避免挡住图标区域里其他图层的选择 */
  /* 线条命中带：线段两端外扩一点、上下按粗细留出可点区域 */
  R.pointInLine = function (layer, p) {
    var w = Math.max(4, Number(layer.w) || 0);
    var thick = Math.max(1, Number(layer.thick) || 3);
    var tolY = Math.max(thick * 1.5, 10);
    return Math.abs(p.x - layer.x) <= w / 2 + 8 && Math.abs(p.y - layer.y) <= tolY;
  };

  R.pointInBorder = function (layer, p) {
    var w = Math.max(4, Number(layer.w) || 0);
    var h = Math.max(4, Number(layer.h) || 0);
    var thick = Math.max(1, Number(layer.thick) || 8);
    var dx = p.x - layer.x;
    var dy = p.y - layer.y;
    var hw = w / 2;
    var hh = h / 2;
    var pad = Math.max(8, thick * 0.5 + 6);
    if (layer.shape === 'circle') {
      var m = Math.min(hw, hh);
      var n = Math.hypot(dx / hw, dy / hh);
      return n <= 1 + pad / m && n >= 1 - (thick * 0.5 + 2) / m;
    }
    var inOuter = Math.abs(dx) <= hw + pad && Math.abs(dy) <= hh + pad;
    var innerPad = thick * 0.5 + 2;
    var inInner = Math.abs(dx) < hw - innerPad && Math.abs(dy) < hh - innerPad;
    return inOuter && !inInner;
  };

  /* 衬底命中整个矩形内部 */
  R.pointInBackdrop = function (layer, p) {
    var w = Math.max(4, Number(layer.w) || 0);
    var h = Math.max(4, Number(layer.h) || 0);
    return Math.abs(p.x - layer.x) <= w / 2 && Math.abs(p.y - layer.y) <= h / 2;
  };

  /* 文字命中整个文字外框（含旋转） */
  R.pointInText = function (layer, p) {
    var tm = textMetrics(layer);
    var rad = ((layer.rot || 0) * Math.PI) / 180;
    var cos = Math.cos(rad);
    var sin = Math.sin(rad);
    var dx = p.x - layer.x;
    var dy = p.y - layer.y;
    var lx = dx * cos + dy * sin;
    var ly = -dx * sin + dy * cos;
    var pad = 6;
    return Math.abs(lx) <= tm.w / 2 + pad && Math.abs(ly) <= tm.h / 2 + pad;
  };

  R.hitLayer = function (slot, p) {
    if (!slot) return null;
    for (var i = slot.layers.length - 1; i >= 0; i--) {
      var L = slot.layers[i];
      if (!L.visible || L.locked) continue;
      if (L.type === 'image') {
        if (R.pointInLayer(L, p)) return L;
      } else if (L.type === 'border') {
        if (R.pointInBorder(L, p)) return L;
      } else if (L.type === 'line') {
        if (R.pointInLine(L, p)) return L;
      } else if (L.type === 'backdrop') {
        if (R.pointInBackdrop(L, p)) return L;
      } else if (L.type === 'text') {
        if (R.pointInText(L, p)) return L;
      }
    }
    return null;
  };

  R.hitHandle = function (layer, scale, p, tolPx) {
    if (!layer || layer.locked) return null;
    var tol = (tolPx || 9) / (scale || 1);
    if (layer.type === 'line') {
      var lp = R.handlePoints(layer, scale);
      if (Math.abs(lp.w.x - p.x) <= tol && Math.abs(lp.w.y - p.y) <= tol) return 'w';
      if (Math.abs(lp.e.x - p.x) <= tol && Math.abs(lp.e.y - p.y) <= tol) return 'e';
      return null;
    }
    if (layer.type === 'image' || layer.type === 'border' || layer.type === 'backdrop' || layer.type === 'text') {
      var pts = R.handlePoints(layer, scale);
      if (!pts) return null;
      var names = (layer.type === 'image' || layer.type === 'text')
        ? ['rot', 'nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']
        : ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
      for (var i = 0; i < names.length; i++) {
        var q = pts[names[i]];
        if (q && Math.abs(q.x - p.x) <= tol && Math.abs(q.y - p.y) <= tol) return names[i];
      }
    } else if (layer.type === 'gradient') {
      if (Math.hypot(layer.x1 - p.x, layer.y1 - p.y) <= tol) return 'g1';
      if (Math.hypot(layer.x2 - p.x, layer.y2 - p.y) <= tol) return 'g2';
    }
    return null;
  };
})();
