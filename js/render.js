/* ===== SNH Backdrop Studio · 渲染引擎（核心） ===== */
(function () {
  'use strict';

  var SNH = window.SNH;
  var M = SNH.model;
  var R = (SNH.render = SNH.render || {});
  var _ = (SNH._r = SNH._r || {});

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

  // 固定种子的胶片颗粒贴图（可重复、不闪烁）
  var grainCanvas = null;
  function getGrainCanvas() {
    if (grainCanvas) return grainCanvas;
    var cv = makeCanvas(128, 128);
    var c = cv.getContext('2d');
    var img = c.createImageData(128, 128);
    var seed = 0x9e3779b9;
    for (var i = 0; i < img.data.length; i += 4) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      var v = Math.round((seed / 4294967296) * 255);
      img.data[i] = v;
      img.data[i + 1] = v;
      img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    c.putImageData(img, 0, 0);
    grainCanvas = cv;
    return cv;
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
    if (L.bright !== 100 && L.bright !== undefined) parts.push('brightness(' + L.bright + '%)');
    if (L.contrast !== 100 && L.contrast !== undefined) parts.push('contrast(' + L.contrast + '%)');
    if (L.saturate !== 100 && L.saturate !== undefined) parts.push('saturate(' + L.saturate + '%)');
    if (L.hue) parts.push('hue-rotate(' + (Number(L.hue) || 0) + 'deg)');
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

  function num(v, lo, hi, dft) {
    var n = Number(v);
    if (!isFinite(n)) n = dft;
    return Math.max(lo, Math.min(hi, n));
  }
  function mixHex(a, b, t) {
    var A = R.hexToRgb(a);
    var B = R.hexToRgb(b);
    var r = Math.round(A.r + (B.r - A.r) * t);
    var g = Math.round(A.g + (B.g - A.g) * t);
    var bl = Math.round(A.b + (B.b - A.b) * t);
    return '#' + [r, g, bl].map(function (v) { return ('0' + v.toString(16)).slice(-2); }).join('');
  }
  function seededRand(seed) {
    var s = (Number(seed) || 1) >>> 0;
    return function () {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }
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
      _.drawImageLayer(ctx, L, doc);
    } else if (L.type === 'border') {
      // 导出背景时，贴合图标的边框向内补画 1px（缩在图标下方），避免程序缩放取整产生漏光缝隙
      var lip = (opts && opts.borderInset > 0 && M.borderFitsIcon(L, doc)) ? (Number(opts.borderInset) || 0) : 0;
      _.drawBorderLayer(ctx, L, lip);
    } else if (L.type === 'line') {
      _.drawLineLayer(ctx, L);
    } else if (L.type === 'backdrop') {
      _.drawBackdropLayer(ctx, L);
    } else if (L.type === 'atmos') {
      _.drawAtmosLayer(ctx, L, doc);
    } else if (L.type === 'deco') {
      _.drawDecoLayer(ctx, L, doc);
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
          // 使用主程序原图（奖杯 / 铃铛），并让原图内容与标题行 / 衬底垂直居中
          // （奖杯原图上下透明留白不对称，按图像中心对齐后视觉上正好居中）
          ctx.drawImage(grec.el, x, cy - gs / 2, gs, gs);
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
        if (!mLb && (mL.type === 'solid' || mL.type === 'atmos' || mL.type === 'deco')) {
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
      if (!lbb && (L.type === 'solid' || L.type === 'atmos' || L.type === 'deco')) {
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
    } else if (L.type === 'solid' || L.type === 'atmos' || L.type === 'deco') {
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
      } else if (L.type === 'atmos') {
        // 氛围图层铺满画布，仅在已选中时允许按住拖动位置，避免挡住下层点击
        if (M.state.activeLayerId === L.id) return L;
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

  _.buildFilter = buildFilter;
  _.cssColor = cssColor;
  _.fadeGradientFor = fadeGradientFor;
  _.getGrainCanvas = getGrainCanvas;
  _.hexHue = hexHue;
  _.hslCss = hslCss;
  _.makeCanvas = makeCanvas;
  _.mixHex = mixHex;
  _.num = num;
  _.paintImage = paintImage;
  _.roundRect = roundRect;
  _.seededRand = seededRand;
  _.tmpCanvas = tmpCanvas;
  _.visibleRect = visibleRect;

})();
