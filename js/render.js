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

  var cacheMap = new Map();
  var tmp = null;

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

  /* ---------- 图层几何 ---------- */
  R.layerBBox = function (layer) {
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

  /* ---------- 单个图层 ---------- */
  function drawLayer(ctx, L, doc) {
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
    }
    ctx.restore();
  }

  /* ---------- 合成 ---------- */
  function build(slot, doc) {
    var cv = makeCanvas(doc.w, doc.h);
    var ctx = cv.getContext('2d');
    ctx.fillStyle = doc.bg;
    ctx.fillRect(0, 0, doc.w, doc.h);
    // 数组末尾 = 图层列表最上面 = 最后绘制，与 PS 的层叠关系一致
    var layers = slot.layers;
    for (var i = 0; i < layers.length; i++) {
      if (layers[i].visible) drawLayer(ctx, layers[i], doc);
    }
    return cv;
  }

  function slotKey(slot, doc) {
    return doc.w + 'x' + doc.h + '|' + doc.bg + '|' + JSON.stringify(slot.layers);
  }

  R.compose = function (slot, doc, fresh) {
    doc = doc || M.doc();
    if (!slot) return makeCanvas(doc.w, doc.h);
    if (fresh) return build(slot, doc);
    var key = slotKey(slot, doc);
    var ent = cacheMap.get(slot.id);
    if (ent && ent.key === key) return ent.canvas;
    var cv = build(slot, doc);
    cacheMap.set(slot.id, { key: key, canvas: cv });
    if (cacheMap.size > 8) cacheMap.delete(cacheMap.keys().next().value);
    return cv;
  };

  R.invalidate = function () {
    cacheMap.clear();
  };

  /* ---------- 缩略图 ---------- */
  R.drawThumb = function (canvas, slot, doc) {
    var src = R.compose(slot, doc);
    var w = canvas.clientWidth || 104;
    var h = Math.max(8, Math.round(w * (doc.h / doc.w)));
    var dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.height = h + 'px';
    var ctx = canvas.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingQuality = 'high';
    var tr = M.cornerRadius ? M.cornerRadius(doc) * (w / doc.w) : 0;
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
    var radius = M.cornerRadius ? M.cornerRadius(doc) : 0;
    ctx.save();
    if (radius > 0) {
      ctx.beginPath();
      roundRect(ctx, 0, 0, doc.w, doc.h, radius);
      ctx.clip();
    }

    if (slot) {
      ctx.drawImage(R.compose(slot, doc), 0, 0, doc.w, doc.h);
    } else {
      ctx.fillStyle = doc.bg;
      ctx.fillRect(0, 0, doc.w, doc.h);
    }

    // 参考图（实机截图），仅用于对齐，不参与导出
    var ov = doc.overlay;
    var ovRec = ov && M.imgOf(ov.srcId);
    if (ov && ov.visible && ovRec) {
      ctx.save();
      ctx.globalAlpha = ov.alpha;
      ctx.drawImage(ovRec.el, 0, 0, doc.w, doc.h);
      ctx.restore();
    }

    if (M.state.view.preview) drawPreview(ctx, doc, v.scale);
    ctx.restore();
    if (M.state.view.guides) drawGuides(ctx, doc, v.scale);
    drawSelection(ctx, slot, v.scale);
    if (M.state.snap) drawSnapLines(ctx, M.state.snap, doc, v.scale);

    ctx.setLineDash([]);
    ctx.lineWidth = 1 / v.scale;
    ctx.strokeStyle = 'rgba(255,255,255,.26)';
    if (radius > 0) {
      ctx.beginPath();
      roundRect(ctx, 0, 0, doc.w, doc.h, radius);
      ctx.stroke();
    } else {
      ctx.strokeRect(0, 0, doc.w, doc.h);
    }

    ctx.restore();
  };

  function drawGuides(ctx, doc, scale) {
    var g = M.GUIDES[doc.tplId] || M.GUIDES.achievement;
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

  /* ---------- 通知预览：按程序实际文案与字体绘制，仅屏幕显示、不导出 ---------- */
  function drawPreview(ctx, doc, scale) {
    var rows = M.PREVIEW[doc.tplId];
    var g = M.GUIDES[doc.tplId];
    if (!rows || !g) return;
    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';

    // 图标位：占位图标（程序内可替换），启动通知为圆形
    if (g.icon) drawIconPlaceholder(ctx, g.icon);

    for (var i = 0; i < rows.length; i++) {
      var item = rows[i];
      var box = g.rows[item.row];
      if (!box) continue;
      var fs = item.size * 3;
      var color = item.tone === 'desc' ? M.PREVIEW.descColor : M.PREVIEW.titleColor;
      var cy = box.y + box.h / 2;
      var x = box.x;

      if (item.glyph) {
        var gs = fs * 1.02;
        drawGlyph(ctx, item.glyph, x, cy - gs / 2, gs, color);
        x += gs + fs * 0.26;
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
      ctx.fillText(item.text, x, cy + fs * 0.02);
    }
    ctx.restore();
  }

  /* 图标位占位图：方形圆角 / 圆形，标识图像可被程序替换 */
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
    var rec = M.imgOf(layer.srcId);
    if (!rec) return null;
    var w = rec.w * layer.sx;
    var h = rec.h * layer.sy;
    var rad = ((layer.rot || 0) * Math.PI) / 180;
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

  function drawSelection(ctx, slot, scale) {
    var L = M.layer();
    if (!L || !slot) return;
    var k = 1 / (scale || 1);

    ctx.save();
    ctx.setLineDash([]);

    if (L.type === 'image') {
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
      var doc = M.doc();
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

  R.hitLayer = function (slot, p) {
    if (!slot) return null;
    for (var i = slot.layers.length - 1; i >= 0; i--) {
      var L = slot.layers[i];
      if (!L.visible || L.type !== 'image') continue;
      if (R.pointInLayer(L, p)) return L;
    }
    return null;
  };

  R.hitHandle = function (layer, scale, p, tolPx) {
    var tol = (tolPx || 9) / (scale || 1);
    if (layer.type === 'image') {
      var pts = R.handlePoints(layer, scale);
      if (!pts) return null;
      var names = ['rot', 'nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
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
