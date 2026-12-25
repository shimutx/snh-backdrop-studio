/* ===== SNH Backdrop Studio · 渲染引擎 · 线条与衬底图层 ===== */
(function () {
  'use strict';

  var SNH = window.SNH;
  var M = SNH.model;
  var R = SNH.render;
  var _ = (SNH._r = SNH._r || {});
  var cssColor = _.cssColor;
  var diamond = _.diamond;
  var hexHue = _.hexHue;
  var hslCss = _.hslCss;
  var mixHex = _.mixHex;
  var roundRect = _.roundRect;
  var seededRand = _.seededRand;
  var star4 = _.star4;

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
    } else if (style === 'sparkdust') {
      // 光尘：柔和发光主线 + 中心亮核 + 断续亮丝 + 周围星屑与星芒
      var sdGlow = ctx.createLinearGradient(lx, 0, rx, 0);
      sdGlow.addColorStop(0, cssColor(hex, 0));
      sdGlow.addColorStop(0.1, cssColor(hex, 0.7));
      sdGlow.addColorStop(0.5, hex);
      sdGlow.addColorStop(0.9, cssColor(hex, 0.7));
      sdGlow.addColorStop(1, cssColor(hex, 0));
      if (glow > 0) {
        ctx.save();
        ctx.shadowColor = hex;
        ctx.shadowBlur = Math.max(4, glow * 1.8);
        seg(lx, rx, Math.max(1, thick * 0.7), sdGlow);
        ctx.restore();
      }
      seg(lx, rx, Math.max(1, thick * 0.55), sdGlow);
      var sdCore = ctx.createLinearGradient(lx, 0, rx, 0);
      sdCore.addColorStop(0, 'rgba(255,255,255,0)');
      sdCore.addColorStop(0.5, 'rgba(255,255,255,.78)');
      sdCore.addColorStop(1, 'rgba(255,255,255,0)');
      seg(lx, rx, Math.max(0.8, thick * 0.22), sdCore);
      var sdRnd = seededRand((Number(L.seed) || 7) + 31);
      var sdHi = hex2 || '#fff7d6';
      for (var ssi = 0; ssi < 9; ssi++) {
        var sa0 = sdRnd();
        var sa1 = Math.min(1, sa0 + 0.05 + sdRnd() * 0.12);
        seg(lx + (rx - lx) * sa0, lx + (rx - lx) * sa1,
          Math.max(1, thick * (0.32 + sdRnd() * 0.34)),
          cssColor(sdHi, 0.22 + sdRnd() * 0.45),
          (sdRnd() - 0.5) * thick * 1.1);
      }
      for (var spk = 0; spk < 26; spk++) {
        var spx = lx + (rx - lx) * sdRnd();
        var spy = y + (sdRnd() - 0.5) * Math.max(6, thick * 4.2);
        var spr = 0.6 + sdRnd() * Math.max(1, thick * 0.45);
        ctx.beginPath();
        ctx.arc(spx, spy, spr, 0, Math.PI * 2);
        ctx.fillStyle = cssColor(sdRnd() > 0.5 ? hex : sdHi, 0.25 + sdRnd() * 0.6);
        ctx.fill();
      }
      for (var sst = 0; sst < 4; sst++) {
        star4(ctx, lx + (rx - lx) * sdRnd(), y + (sdRnd() - 0.5) * thick * 1.6,
          Math.max(2, thick * 1.1), sdHi, hex, Math.max(0.8, thick * 0.16));
      }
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
    } else if (style === 'fireflies') {
      // 萤火：朦胧主线 + 漂浮光球（径向柔光）+ 亮核 + 点缀微粒
      var ffRnd = seededRand((Number(L.seed) || 7) + 53);
      var ffHi = hex2 || '#fff7d6';
      var ffGlow = ctx.createLinearGradient(lx, 0, rx, 0);
      ffGlow.addColorStop(0, cssColor(hex, 0));
      ffGlow.addColorStop(0.14, cssColor(hex, 0.55));
      ffGlow.addColorStop(0.5, cssColor(hex, 0.85));
      ffGlow.addColorStop(0.86, cssColor(hex, 0.55));
      ffGlow.addColorStop(1, cssColor(hex, 0));
      if (glow > 0) {
        ctx.save();
        ctx.shadowColor = hex;
        ctx.shadowBlur = Math.max(4, glow * 2.2);
        seg(lx, rx, Math.max(1, thick * 0.6), ffGlow);
        ctx.restore();
      }
      seg(lx, rx, Math.max(1, thick * 0.4), ffGlow);
      var ffCore = ctx.createLinearGradient(lx, 0, rx, 0);
      ffCore.addColorStop(0, 'rgba(255,255,255,0)');
      ffCore.addColorStop(0.5, 'rgba(255,255,255,.6)');
      ffCore.addColorStop(1, 'rgba(255,255,255,0)');
      seg(lx, rx, Math.max(0.8, thick * 0.18), ffCore);
      var ffCount = Math.max(8, Math.min(24, Math.round(w / 40)));
      for (var ffi = 0; ffi < ffCount; ffi++) {
        var ffx = lx + (rx - lx) * ffRnd();
        var ffy = y + (ffRnd() - 0.5) * Math.max(8, thick * 5.4);
        var ffr = Math.max(2, thick * (0.8 + ffRnd() * 1.8));
        var ffc = ffRnd() > 0.4 ? hex : ffHi;
        var ffg = ctx.createRadialGradient(ffx, ffy, 0, ffx, ffy, ffr * 2.4);
        ffg.addColorStop(0, cssColor(ffHi, 0.72));
        ffg.addColorStop(0.28, cssColor(ffc, 0.5));
        ffg.addColorStop(1, cssColor(ffc, 0));
        ctx.fillStyle = ffg;
        ctx.beginPath();
        ctx.arc(ffx, ffy, ffr * 2.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(ffx, ffy, Math.max(0.7, ffr * 0.36), 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,.85)';
        ctx.fill();
      }
      for (var ffp = 0; ffp < 18; ffp++) {
        var ffpx = lx + (rx - lx) * ffRnd();
        var ffpy = y + (ffRnd() - 0.5) * Math.max(6, thick * 3.4);
        ctx.beginPath();
        ctx.arc(ffpx, ffpy, 0.5 + ffRnd() * Math.max(1, thick * 0.28), 0, Math.PI * 2);
        ctx.fillStyle = cssColor(ffRnd() > 0.5 ? hex : ffHi, 0.2 + ffRnd() * 0.45);
        ctx.fill();
      }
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

    if (style === 'cut') {
      // 切角：四角斜切的底板，圆角滑块控制切角大小
      var cc = Math.max(4, Math.min(Math.min(w, h) * 0.45, radius * 1.2 + 4));
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x + cc, y);
      ctx.lineTo(x + w - cc, y);
      ctx.lineTo(x + w, y + cc);
      ctx.lineTo(x + w, y + h - cc);
      ctx.lineTo(x + w - cc, y + h);
      ctx.lineTo(x + cc, y + h);
      ctx.lineTo(x, y + h - cc);
      ctx.lineTo(x, y + cc);
      ctx.closePath();
      var cutG = ctx.createLinearGradient(x, y, x + w, y + h);
      cutG.addColorStop(0, cssColor(hex, a));
      cutG.addColorStop(1, cssColor(hex, a * 0.82));
      ctx.fillStyle = cutG;
      ctx.fill();
      ctx.strokeStyle = cssColor(mixHex(hex, '#ffffff', 0.28), Math.min(1, a * 0.55));
      ctx.lineWidth = Math.max(1, Math.min(w, h) * 0.025);
      ctx.stroke();
      ctx.restore();
      ctx.restore();
      return;
    }

    if (style === 'slant') {
      // 斜切：左右边缘倾斜的平行四边形底板，圆角滑块控制倾斜幅度
      var sk = Math.max(6, Math.min(w * 0.2, radius * 1.6 + 4));
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x + sk, y);
      ctx.lineTo(x + w, y);
      ctx.lineTo(x + w - sk, y + h);
      ctx.lineTo(x, y + h);
      ctx.closePath();
      var slantG = ctx.createLinearGradient(x, 0, x + w, 0);
      slantG.addColorStop(0, cssColor(hex, a * 0.92));
      slantG.addColorStop(0.55, cssColor(hex, a));
      slantG.addColorStop(1, cssColor(hex, a * 0.86));
      ctx.fillStyle = slantG;
      ctx.fill();
      ctx.restore();
      ctx.restore();
      return;
    }

    if (style === 'outline') {
      // 描边：半透明暗底 + 外圈亮色描边，轮廓清晰又有层次
      var oLw = Math.max(2, Math.min(w, h) * 0.045);
      ctx.save();
      shape();
      ctx.fillStyle = cssColor(hex, a * 0.34);
      ctx.fill();
      ctx.strokeStyle = cssColor(mixHex(hex, '#ffffff', 0.36), Math.min(1, a + 0.12));
      ctx.lineWidth = oLw;
      ctx.stroke();
      var ix = x + oLw * 1.5;
      var iy = y + oLw * 1.5;
      var iw = w - oLw * 3;
      var ih = h - oLw * 3;
      if (iw > 4 && ih > 4) {
        var ir = Math.max(0, Math.min(radius - oLw * 1.2, iw / 2, ih / 2));
        ctx.beginPath();
        if (ir > 0.01) roundRect(ctx, ix, iy, iw, ih, ir);
        else ctx.rect(ix, iy, iw, ih);
        ctx.strokeStyle = cssColor(hex, Math.min(1, a * 0.9));
        ctx.lineWidth = Math.max(1, oLw * 0.35);
        ctx.stroke();
      }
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

  _.drawBackdropLayer = drawBackdropLayer;
  _.drawLineLayer = drawLineLayer;
})();
