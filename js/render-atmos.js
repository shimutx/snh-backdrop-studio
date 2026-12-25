/* ===== SNH Backdrop Studio · 渲染引擎 · 氛围图层 ===== */
(function () {
  'use strict';

  var SNH = window.SNH;
  var M = SNH.model;
  var R = SNH.render;
  var _ = (SNH._r = SNH._r || {});
  var cssColor = _.cssColor;
  var mixHex = _.mixHex;
  var seededRand = _.seededRand;

  /* ---------- 氛围装饰图层：光斑 / 星尘 / 光带 / 暗角 / 柔光 / 光格 / 光环 / 星轨 ---------- */

  function drawAtmosLayer(ctx, L, doc) {
    var w = doc.w;
    var h = doc.h;
    var hex = L.hex || '#2cc7d8';
    var hex2 = L.hex2 || '#ffffff';
    var density = Math.max(0, Math.min(100, Number(L.density) === undefined ? 55 : Number(L.density)));
    var size = Math.max(0, Math.min(100, Number(L.size) === undefined ? 50 : Number(L.size)));
    var style = L.style || 'bokeh';
    var rnd = seededRand(L.seed);
    var offX = Number(L.x) || 0;
    var offY = Number(L.y) || 0;
    function atmoWrapX(v) {
      if (!offX) return v;
      var r = (v + offX) % w;
      return r < 0 ? r + w : r;
    }
    function atmoWrapY(v) {
      if (!offY) return v;
      var r = (v + offY) % h;
      return r < 0 ? r + h : r;
    }

    ctx.save();
    if (style === 'vignette') {
      // 暗角：四周压暗，size 控制暗角收拢范围，density 控制压暗强度
      var inner = Math.max(0.12, 0.68 - (size / 100) * 0.46);
      var maxA = Math.min(0.95, 0.25 + (density / 100) * 0.7);
      var vg = ctx.createRadialGradient(w / 2 + offX, h / 2 + offY, Math.min(w, h) * inner * 0.5, w / 2 + offX, h / 2 + offY, Math.hypot(w, h) * 0.58);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(0.62, 'rgba(0,0,0,' + (maxA * 0.35).toFixed(3) + ')');
      vg.addColorStop(1, 'rgba(0,0,0,' + maxA.toFixed(3) + ')');
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
      return;
    }
    if (style === 'beam') {
      // 光带：斜向穿过画布的半透明光束
      var ang = ((Number(L.angle) || -32) * Math.PI) / 180;
      var diag = Math.hypot(w, h);
      var count = Math.max(3, Math.round(3 + density / 18));
      ctx.translate(w / 2 + offX, h / 2 + offY);
      ctx.rotate(ang);
      for (var b = 0; b < count; b++) {
        var ox = (rnd() - 0.5) * diag * 0.9;
        var bw = diag * (0.025 + (size / 100) * 0.09) * (0.55 + rnd() * 0.85);
        var ba = 0.06 + rnd() * 0.2 * (0.4 + density / 100);
        var col = b % 3 === 0 ? hex2 : hex;
        var bg = ctx.createLinearGradient(-diag / 2, 0, diag / 2, 0);
        bg.addColorStop(0, cssColor(col, 0));
        bg.addColorStop(0.35, cssColor(col, ba * 0.55));
        bg.addColorStop(0.5, cssColor(col, ba));
        bg.addColorStop(0.65, cssColor(col, ba * 0.55));
        bg.addColorStop(1, cssColor(col, 0));
        ctx.save();
        ctx.translate(ox, 0);
        ctx.fillStyle = bg;
        ctx.fillRect(-diag / 2, -diag, diag, diag * 2);
        ctx.restore();
      }
      ctx.restore();
      return;
    }
    if (style === 'dust') {
      // 星尘：大量细小光点 + 少量十字星芒
      var dc = Math.round(40 + (density / 100) * 220);
      var maxR = 0.7 + (size / 100) * 1.8;
      for (var d = 0; d < dc; d++) {
        var dx = atmoWrapX(rnd() * w);
        var dy = atmoWrapY(rnd() * h);
        var dr = maxR * (0.35 + rnd() * 0.9);
        var da = 0.25 + rnd() * 0.7;
        var dcol = rnd() > 0.72 ? hex2 : hex;
        ctx.beginPath();
        ctx.arc(dx, dy, dr, 0, Math.PI * 2);
        ctx.fillStyle = cssColor(dcol, da);
        ctx.fill();
        if (d % 17 === 0) {
          var sr = dr * (3.2 + rnd() * 3.4);
          ctx.save();
          ctx.translate(dx, dy);
          ctx.strokeStyle = cssColor(hex2, da * 0.75);
          ctx.lineWidth = Math.max(0.7, dr * 0.55);
          ctx.beginPath();
          ctx.moveTo(-sr, 0); ctx.lineTo(sr, 0);
          ctx.moveTo(0, -sr); ctx.lineTo(0, sr);
          ctx.stroke();
          ctx.restore();
        }
      }
      ctx.restore();
      return;
    }
    if (style === 'glow') {
      // 柔光：大块柔和色雾，密度控制层数、大小控制范围
      var gc = Math.round(2 + (density / 100) * 4);
      for (var gi = 0; gi < gc; gi++) {
        var gx = atmoWrapX(w * (0.12 + rnd() * 0.76));
        var gy = atmoWrapY(h * (0.1 + rnd() * 0.8));
        var gr0 = Math.min(w, h) * (0.35 + (size / 100) * 0.75) * (0.65 + rnd() * 0.7);
        var ga = 0.1 + (density / 100) * 0.22;
        var gcol = gi % 2 === 0 ? hex : hex2;
        var gg = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr0);
        gg.addColorStop(0, cssColor(gcol, ga));
        gg.addColorStop(0.55, cssColor(gcol, ga * 0.45));
        gg.addColorStop(1, cssColor(gcol, 0));
        ctx.fillStyle = gg;
        ctx.fillRect(0, 0, w, h);
      }
      ctx.restore();
      return;
    }
    if (style === 'grid') {
      // 光格：细线 + 交点小光点，密度控制间距、大小控制线粗
      var step = Math.max(18, Math.min(w, h) / (4 + (density / 100) * 16));
      var lw = Math.max(0.6, (size / 100) * 1.8 + 0.4);
      ctx.strokeStyle = cssColor(hex, 0.18 + (density / 100) * 0.28);
      ctx.lineWidth = lw;
      var gsx = ((step * 0.5 + offX) % step + step) % step;
      var gsy = ((step * 0.5 + offY) % step + step) % step;
      ctx.beginPath();
      for (var gx2 = gsx; gx2 < w; gx2 += step) {
        ctx.moveTo(gx2, 0);
        ctx.lineTo(gx2, h);
      }
      for (var gy2 = gsy; gy2 < h; gy2 += step) {
        ctx.moveTo(0, gy2);
        ctx.lineTo(w, gy2);
      }
      ctx.stroke();
      ctx.fillStyle = cssColor(hex2, 0.5);
      for (var gx3 = gsx; gx3 < w; gx3 += step) {
        for (var gy3 = gsy; gy3 < h; gy3 += step) {
          ctx.beginPath();
          ctx.arc(gx3, gy3, Math.max(0.7, lw * 1.1), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
      return;
    }
    if (style === 'rings') {
      // 光环：散布的半透明同心圆环
      var rc = Math.round(4 + (density / 100) * 16);
      var maxR = Math.min(w, h) * (0.06 + (size / 100) * 0.26);
      for (var ri = 0; ri < rc; ri++) {
        var rx = atmoWrapX(rnd() * w);
        var ry = atmoWrapY(rnd() * h);
        var rr = maxR * (0.3 + rnd() * 0.95);
        var ra = 0.1 + rnd() * 0.3;
        var rcol = ri % 3 === 0 ? hex2 : hex;
        ctx.strokeStyle = cssColor(rcol, ra);
        ctx.lineWidth = Math.max(1, rr * 0.09);
        ctx.beginPath();
        ctx.arc(rx, ry, rr, 0, Math.PI * 2);
        ctx.stroke();
        if (rnd() > 0.45) {
          ctx.strokeStyle = cssColor(hex2, ra * 0.55);
          ctx.lineWidth = Math.max(0.8, rr * 0.045);
          ctx.beginPath();
          ctx.arc(rx, ry, rr * 0.62, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.restore();
      return;
    }
    if (style === 'streaks') {
      // 星轨：沿角度斜向划过的流星线条
      var sc = Math.round(5 + (density / 100) * 22);
      var ang2 = ((Number(L.angle) || -32) * Math.PI) / 180;
      var unitX = Math.cos(ang2);
      var unitY = Math.sin(ang2);
      var diag2 = Math.hypot(w, h);
      for (var si = 0; si < sc; si++) {
        var sx0 = atmoWrapX(rnd() * w);
        var sy0 = atmoWrapY(rnd() * h);
        var len = diag2 * (0.08 + (size / 100) * 0.34) * (0.45 + rnd() * 0.8);
        var sx1 = sx0 + unitX * len;
        var sy1 = sy0 + unitY * len;
        var sa = 0.16 + rnd() * 0.42;
        var scol = rnd() > 0.65 ? hex2 : hex;
        var sg = ctx.createLinearGradient(sx0, sy0, sx1, sy1);
        sg.addColorStop(0, cssColor(scol, 0));
        sg.addColorStop(0.75, cssColor(scol, sa * 0.6));
        sg.addColorStop(1, cssColor(scol, sa));
        ctx.strokeStyle = sg;
        ctx.lineWidth = Math.max(0.8, (size / 100) * 2.4 + 0.5);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sx0, sy0);
        ctx.lineTo(sx1, sy1);
        ctx.stroke();
        ctx.fillStyle = cssColor(hex2, sa);
        ctx.beginPath();
        ctx.arc(sx1, sy1, ctx.lineWidth * 0.9, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      return;
    }
    if (style === 'aurora') {
      // 极光：多条柔和光幕带
      var abands = Math.max(3, Math.round(3 + (density / 100) * 4));
      for (var ai = 0; ai < abands; ai++) {
        var abColor = ai % 2 === 0 ? hex : hex2;
        var abBase = atmoWrapY((h / (abands + 1)) * (ai + 1) + (rnd() - 0.5) * h * 0.06);
        var abAmp = h * (0.06 + (size / 100) * 0.12) * (0.6 + rnd() * 0.7);
        var abPhase = rnd() * Math.PI * 2;
        var abAlpha = 0.14 + (density / 100) * 0.24;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.filter = 'blur(' + Math.max(3, Math.min(18, h * 0.045)) + 'px)';
        ctx.strokeStyle = cssColor(abColor, abAlpha);
        ctx.lineWidth = Math.max(8, h * (0.06 + (size / 100) * 0.14));
        ctx.beginPath();
        var abSteps = 24;
        for (var aj = 0; aj <= abSteps; aj++) {
          var ax = (w * aj) / abSteps;
          var abU = aj / abSteps - offX / w;
          var ay = abBase + Math.sin(abU * Math.PI * 2.2 + abPhase) * abAmp +
            Math.sin(abU * Math.PI * 5 + ai) * abAmp * 0.35;
          if (aj === 0) ctx.moveTo(ax, ay); else ctx.lineTo(ax, ay);
        }
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
      return;
    }
    if (style === 'nebula') {
      // 星云：多团柔和彩色云雾
      var nc = Math.round(4 + (density / 100) * 7);
      var maxNR = Math.min(w, h) * (0.22 + (size / 100) * 0.48);
      for (var ni = 0; ni < nc; ni++) {
        var nx = atmoWrapX(w * (0.08 + rnd() * 0.84));
        var ny = atmoWrapY(h * (0.08 + rnd() * 0.84));
        var nr = maxNR * (0.45 + rnd() * 0.65);
        var ncol = ni % 3 === 0 ? hex2 : (ni % 3 === 1 ? hex : mixHex(hex, '#ffffff', 0.35));
        var na = 0.1 + rnd() * 0.2 + (density / 100) * 0.06;
        var ng = ctx.createRadialGradient(nx, ny, nr * 0.05, nx, ny, nr);
        ng.addColorStop(0, cssColor(ncol, na));
        ng.addColorStop(0.45, cssColor(ncol, na * 0.5));
        ng.addColorStop(1, cssColor(ncol, 0));
        ctx.fillStyle = ng;
        ctx.beginPath();
        ctx.arc(nx, ny, nr, 0, Math.PI * 2);
        ctx.fill();
      }
      var nstars = Math.round(12 + density * 0.5);
      for (var ns = 0; ns < nstars; ns++) {
        ctx.beginPath();
        ctx.arc(atmoWrapX(rnd() * w), atmoWrapY(rnd() * h), 0.5 + rnd() * 1.2, 0, Math.PI * 2);
        ctx.fillStyle = cssColor(hex2, 0.2 + rnd() * 0.5);
        ctx.fill();
      }
      ctx.restore();
      return;
    }
    if (style === 'snowfall') {
      // 飘雪：柔和发光雪点 + 少量六角雪花
      var sfCount = Math.round(26 + (density / 100) * 120);
      var sfMax = Math.min(w, h) * (0.012 + (size / 100) * 0.03);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (var sfi = 0; sfi < sfCount; sfi++) {
        var sfx = atmoWrapX(rnd() * w);
        var sfy = atmoWrapY(rnd() * h);
        var sfr = sfMax * (0.35 + rnd() * 1.1);
        var sfa = 0.3 + rnd() * 0.55;
        var sfcol = rnd() > 0.55 ? hex2 : hex;
        if (sfi % 14 === 0) {
          var sfs = sfr * 3.2;
          ctx.save();
          ctx.translate(sfx, sfy);
          ctx.strokeStyle = cssColor(sfcol, Math.min(0.85, sfa * 0.9));
          ctx.lineWidth = Math.max(0.7, sfr * 0.28);
          ctx.lineCap = 'round';
          for (var sfa2 = 0; sfa2 < 3; sfa2++) {
            var sfaAng = (sfa2 * Math.PI) / 3;
            var sdx = Math.cos(sfaAng) * sfs;
            var sdy = Math.sin(sfaAng) * sfs;
            ctx.beginPath();
            ctx.moveTo(-sdx, -sdy);
            ctx.lineTo(sdx, sdy);
            ctx.stroke();
            for (var sfb = -1; sfb <= 1; sfb += 2) {
              var sfBranch = sfaAng + 0.85 * sfb;
              var sfArm = sfs * 0.42;
              ctx.beginPath();
              ctx.moveTo(sdx * 0.62, sdy * 0.62);
              ctx.lineTo(sdx * 0.62 + Math.cos(sfBranch) * sfArm, sdy * 0.62 + Math.sin(sfBranch) * sfArm);
              ctx.stroke();
            }
          }
          ctx.restore();
        }
        var sfg = ctx.createRadialGradient(sfx, sfy, 0, sfx, sfy, sfr * 2.6);
        sfg.addColorStop(0, cssColor(hex2, sfa));
        sfg.addColorStop(0.3, cssColor(sfcol, sfa * 0.62));
        sfg.addColorStop(1, cssColor(sfcol, 0));
        ctx.fillStyle = sfg;
        ctx.beginPath();
        ctx.arc(sfx, sfy, sfr * 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(sfx, sfy, Math.max(0.7, sfr * 0.7), 0, Math.PI * 2);
        ctx.fillStyle = cssColor(hex2, Math.min(0.95, sfa + 0.1));
        ctx.fill();
      }
      ctx.restore();
      ctx.restore();
      return;
    }
    if (style === 'rain') {
      // 光雨：斜向细亮雨丝（头亮尾淡 + 柔光外层，均匀铺满画布）
      var rnCount = Math.round(30 + (density / 100) * 90);
      var rnAng = ((L.angle === undefined ? 78 : Number(L.angle)) * Math.PI) / 180;
      var rnDx = Math.cos(rnAng);
      var rnDy = Math.sin(rnAng);
      var rnDiag = Math.hypot(w, h);
      var rnLenBase = Math.max(12, rnDiag * (0.06 + (size / 100) * 0.14));
      var rnLw = Math.max(1.1, 0.8 + (size / 100) * 2.4);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (var ri2 = 0; ri2 < rnCount; ri2++) {
        var rlen = rnLenBase * (0.55 + rnd() * 0.9);
        var rcx = atmoWrapX(rnd() * w);
        var rcy = atmoWrapY(rnd() * h);
        var rx0 = rcx - rnDx * rlen * 0.5;
        var ry0 = rcy - rnDy * rlen * 0.5;
        var rx1 = rcx + rnDx * rlen * 0.5;
        var ry1 = rcy + rnDy * rlen * 0.5;
        var ralpha2 = 0.32 + rnd() * 0.5;
        var rcol2 = rnd() > 0.68 ? hex2 : hex;
        var rgHalo = ctx.createLinearGradient(rx0, ry0, rx1, ry1);
        rgHalo.addColorStop(0, cssColor(rcol2, 0));
        rgHalo.addColorStop(0.6, cssColor(rcol2, ralpha2 * 0.18));
        rgHalo.addColorStop(1, cssColor(hex2, ralpha2 * 0.38));
        ctx.strokeStyle = rgHalo;
        ctx.lineWidth = rnLw * 2.6;
        ctx.beginPath();
        ctx.moveTo(rx0, ry0);
        ctx.lineTo(rx1, ry1);
        ctx.stroke();
        var rgCore = ctx.createLinearGradient(rx0, ry0, rx1, ry1);
        rgCore.addColorStop(0, cssColor(rcol2, 0));
        rgCore.addColorStop(0.55, cssColor(rcol2, ralpha2 * 0.55));
        rgCore.addColorStop(1, cssColor(hex2, ralpha2));
        ctx.strokeStyle = rgCore;
        ctx.lineWidth = rnLw;
        ctx.beginPath();
        ctx.moveTo(rx0, ry0);
        ctx.lineTo(rx1, ry1);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(rx1, ry1, rnLw * 1.05, 0, Math.PI * 2);
        ctx.fillStyle = cssColor(hex2, Math.min(0.95, ralpha2 + 0.18));
        ctx.fill();
        if (ri2 % 3 === 0) {
          ctx.beginPath();
          ctx.arc(rx1 - rnDx * rlen * 0.42 + (rnd() - 0.5) * rnLw * 5, ry1 - rnDy * rlen * 0.42 + (rnd() - 0.5) * rnLw * 4, rnLw * 0.75, 0, Math.PI * 2);
          ctx.fillStyle = cssColor(rcol2, ralpha2 * 0.55);
          ctx.fill();
        }
      }
      ctx.restore();
      ctx.restore();
      return;
    }
    if (style === 'bubbles') {
      // 气泡：带高光边缘的半透明漂浮气泡
      var bubCount = Math.round(8 + (density / 100) * 26);
      var bubMax = Math.min(w, h) * (0.04 + (size / 100) * 0.1);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (var bi2 = 0; bi2 < bubCount; bi2++) {
        var bx2 = atmoWrapX(rnd() * w);
        var by2 = atmoWrapY(rnd() * h);
        var br2 = bubMax * (0.35 + rnd() * 1.15);
        var bcol2 = rnd() > 0.7 ? hex2 : hex;
        var bubG = ctx.createRadialGradient(bx2 - br2 * 0.32, by2 - br2 * 0.36, br2 * 0.05, bx2, by2, br2);
        bubG.addColorStop(0, cssColor(hex2, 0.3));
        bubG.addColorStop(0.55, cssColor(bcol2, 0.05));
        bubG.addColorStop(0.86, cssColor(bcol2, 0.2));
        bubG.addColorStop(1, cssColor(bcol2, 0));
        ctx.fillStyle = bubG;
        ctx.beginPath();
        ctx.arc(bx2, by2, br2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = cssColor(hex2, 0.28 + rnd() * 0.3);
        ctx.lineWidth = Math.max(0.8, br2 * 0.075);
        ctx.beginPath();
        ctx.arc(bx2, by2, br2 * 0.92, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(bx2 - br2 * 0.3, by2 - br2 * 0.34, br2 * 0.16, 0, Math.PI * 2);
        ctx.fillStyle = cssColor(hex2, 0.55);
        ctx.fill();
      }
      ctx.restore();
      ctx.restore();
      return;
    }
    if (style === 'petals') {
      // 花雨：飘落的花朵花瓣
      var ptCount = Math.round(9 + (density / 100) * 26);
      var ptBase = Math.min(w, h) * (0.02 + (size / 100) * 0.042);
      for (var pi2 = 0; pi2 < ptCount; pi2++) {
        var px2 = atmoWrapX(rnd() * w);
        var py2 = atmoWrapY(rnd() * h);
        var ps = ptBase * (0.6 + rnd() * 1.15);
        var prot = rnd() * Math.PI * 2;
        var pcol = rnd() > 0.55 ? hex2 : hex;
        var pa = 0.34 + rnd() * 0.46;
        ctx.save();
        ctx.translate(px2, py2);
        ctx.rotate(prot);
        ctx.beginPath();
        ctx.moveTo(0, -ps);
        ctx.bezierCurveTo(ps * 0.95, -ps * 0.45, ps * 0.85, ps * 0.72, 0, ps);
        ctx.bezierCurveTo(-ps * 0.85, ps * 0.72, -ps * 0.95, -ps * 0.45, 0, -ps);
        ctx.closePath();
        ctx.fillStyle = cssColor(pcol, pa * 0.55);
        ctx.fill();
        ctx.strokeStyle = cssColor(hex2, pa * 0.75);
        ctx.lineWidth = Math.max(0.8, ps * 0.1);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, -ps * 0.65);
        ctx.lineTo(0, ps * 0.72);
        ctx.strokeStyle = cssColor(hex2, pa * 0.35);
        ctx.lineWidth = Math.max(0.6, ps * 0.06);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
      return;
    }
    if (style === 'lightning') {
      // 闪电：带分支的发光折线闪电
      var ltCount = Math.max(2, Math.round(2 + (density / 100) * 3));
      var ltW = Math.max(1.4, 1 + (size / 100) * 2.4);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      var lY0 = -h * 0.06 - Math.max(0, offY);
      var lY1 = h * 1.06 + Math.max(0, -offY);
      for (var li = 0; li < ltCount; li++) {
        var lStartX = atmoWrapX(w * (0.12 + rnd() * 0.76));
        var lEndX = lStartX + (rnd() - 0.5) * w * 0.22;
        var lSteps = 8;
        var lpts = [[lStartX, lY0]];
        for (var ls = 1; ls <= lSteps; ls++) {
          var lfrac = ls / lSteps;
          var lpx = lStartX + (lEndX - lStartX) * lfrac + (ls === lSteps ? 0 : (rnd() - 0.5) * Math.max(10, w * 0.035));
          var lpy = lY0 + (lY1 - lY0) * lfrac;
          lpts.push([lpx, lpy]);
        }
        ctx.strokeStyle = cssColor(hex, 0.26);
        ctx.lineWidth = ltW * 5;
        ctx.beginPath();
        for (var lp1 = 0; lp1 < lpts.length; lp1++) {
          if (lp1 === 0) ctx.moveTo(lpts[lp1][0], lpts[lp1][1]); else ctx.lineTo(lpts[lp1][0], lpts[lp1][1]);
        }
        ctx.stroke();
        ctx.strokeStyle = cssColor(hex2, 0.92);
        ctx.lineWidth = ltW;
        ctx.beginPath();
        for (var lp2 = 0; lp2 < lpts.length; lp2++) {
          if (lp2 === 0) ctx.moveTo(lpts[lp2][0], lpts[lp2][1]); else ctx.lineTo(lpts[lp2][0], lpts[lp2][1]);
        }
        ctx.stroke();
        var bIdx = 2 + Math.floor(rnd() * (lSteps - 4));
        var bp = lpts[bIdx];
        var bdx = (rnd() > 0.5 ? 1 : -1) * Math.max(12, w * 0.03);
        var bdy = Math.max(14, h * 0.16);
        ctx.strokeStyle = cssColor(hex2, 0.75);
        ctx.lineWidth = ltW * 0.55;
        ctx.beginPath();
        ctx.moveTo(bp[0], bp[1]);
        ctx.lineTo(bp[0] + bdx * 0.5, bp[1] + bdy * 0.5);
        ctx.lineTo(bp[0] + bdx, bp[1] + bdy);
        ctx.stroke();
      }
      ctx.restore();
      ctx.restore();
      return;
    }
    if (style === 'lens') {
      // 镜头光晕：主光斑 + 横向光芒 + 一串半透明鬼影圆
      var lfx = atmoWrapX(w * (0.24 + rnd() * 0.52));
      var lfy = atmoWrapY(h * (0.28 + rnd() * 0.44));
      var lfBase = Math.min(w, h) * (0.18 + (size / 100) * 0.32);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      var lfG = ctx.createRadialGradient(lfx, lfy, 0, lfx, lfy, lfBase);
      lfG.addColorStop(0, cssColor(hex2, 0.75));
      lfG.addColorStop(0.18, cssColor(hex, 0.42));
      lfG.addColorStop(0.55, cssColor(hex, 0.12));
      lfG.addColorStop(1, cssColor(hex, 0));
      ctx.fillStyle = lfG;
      ctx.beginPath();
      ctx.arc(lfx, lfy, lfBase, 0, Math.PI * 2);
      ctx.fill();
      var lfLen = lfBase * 2.6;
      var lfSg = ctx.createLinearGradient(lfx - lfLen, lfy, lfx + lfLen, lfy);
      lfSg.addColorStop(0, cssColor(hex, 0));
      lfSg.addColorStop(0.5, cssColor(hex2, 0.55));
      lfSg.addColorStop(1, cssColor(hex, 0));
      ctx.strokeStyle = lfSg;
      ctx.lineWidth = Math.max(1.2, lfBase * 0.055);
      ctx.beginPath();
      ctx.moveTo(lfx - lfLen, lfy);
      ctx.lineTo(lfx + lfLen, lfy);
      ctx.stroke();
      // 密度为 0 时不绘制鬼影圆
      var lfGhosts = density <= 0 ? 0 : 4;
      for (var lgi = 1; lgi <= lfGhosts; lgi++) {
        var lgt = lgi / 5;
        var cgx = lfx + (w / 2 - lfx) * lgt * 1.6 - lfBase * 0.9 * lgt;
        var cgy = lfy + (h / 2 - lfy) * lgt * 1.6 + lfBase * 0.28 * lgt;
        var cgr = lfBase * (0.12 + lgt * 0.18);
        var ccol = lgi % 2 ? hex : hex2;
        ctx.fillStyle = cssColor(ccol, 0.06);
        ctx.strokeStyle = cssColor(ccol, 0.28 - lgt * 0.03);
        ctx.lineWidth = Math.max(1, cgr * 0.07);
        ctx.beginPath();
        ctx.arc(cgx, cgy, cgr, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
      ctx.restore();
      return;
    }
    if (style === 'fireflies') {
      // 萤火：带柔和大光晕的明亮萤火点
      var ffCount = Math.round(12 + (density / 100) * 34);
      var ffR = Math.min(w, h) * (0.014 + (size / 100) * 0.032);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (var fi2 = 0; fi2 < ffCount; fi2++) {
        var fx2 = atmoWrapX(rnd() * w);
        var fy2 = atmoWrapY(rnd() * h);
        var fr2 = ffR * (0.45 + rnd() * 1.1);
        var fcol = rnd() > 0.6 ? hex2 : hex;
        var fa = 0.35 + rnd() * 0.55;
        var fg = ctx.createRadialGradient(fx2, fy2, 0, fx2, fy2, fr2 * 3.4);
        fg.addColorStop(0, cssColor(hex2, fa));
        fg.addColorStop(0.22, cssColor(fcol, fa * 0.75));
        fg.addColorStop(0.55, cssColor(fcol, fa * 0.22));
        fg.addColorStop(1, cssColor(fcol, 0));
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(fx2, fy2, fr2 * 3.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = cssColor(hex2, Math.min(1, fa + 0.2));
        ctx.beginPath();
        ctx.arc(fx2, fy2, Math.max(0.7, fr2 * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      ctx.restore();
      return;
    }
    if (style === 'caustics') {
      // 水光：起伏流动的水纹光带与细碎反光点
      var csLines = Math.max(4, Math.round(4 + (density / 100) * 7));
      var csAmp = h * (0.035 + (size / 100) * 0.085);
      var csLw = Math.max(1, 0.8 + (size / 100) * 2.2);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (var ci = 0; ci < csLines; ci++) {
        var csBase = atmoWrapY(h * ((ci + 0.5) / csLines) + (rnd() - 0.5) * h * 0.05);
        var csPhase = rnd() * Math.PI * 2;
        var csFreq = 1.2 + rnd() * 2.4;
        var csAlpha = 0.14 + rnd() * 0.24 + (density / 100) * 0.05;
        var csCol = ci % 2 ? hex2 : hex;
        ctx.strokeStyle = cssColor(csCol, csAlpha);
        ctx.lineWidth = csLw * (0.65 + rnd() * 0.7);
        ctx.beginPath();
        var csSteps = 36;
        for (var cj = 0; cj <= csSteps; cj++) {
          var cx2 = (w * cj) / csSteps;
          var csU = cj / csSteps - offX / w;
          var cy2 = csBase + Math.sin(csU * Math.PI * 2 * csFreq + csPhase) * csAmp +
            Math.sin(csU * Math.PI * 6.2 + csPhase * 1.7) * csAmp * 0.32;
          if (cj === 0) ctx.moveTo(cx2, cy2); else ctx.lineTo(cx2, cy2);
        }
        ctx.stroke();
      }
      var csGlints = Math.round(6 + (density / 100) * 16);
      for (var cg = 0; cg < csGlints; cg++) {
        var gx4 = atmoWrapX(rnd() * w);
        var gy4 = atmoWrapY(rnd() * h);
        var gr4 = Math.max(1.2, Math.min(w, h) * (0.008 + (size / 100) * 0.012));
        var gg4 = ctx.createRadialGradient(gx4, gy4, 0, gx4, gy4, gr4 * 2.4);
        gg4.addColorStop(0, cssColor(hex2, 0.55));
        gg4.addColorStop(0.5, cssColor(hex, 0.2));
        gg4.addColorStop(1, cssColor(hex, 0));
        ctx.fillStyle = gg4;
        ctx.beginPath();
        ctx.arc(gx4, gy4, gr4 * 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      ctx.restore();
      return;
    }
    // 默认：光斑 bokeh
    var bc = Math.round(10 + (density / 100) * 34);
    var rBase = Math.min(w, h) * (0.035 + (size / 100) * 0.11);
    for (var i = 0; i < bc; i++) {
      var bx = atmoWrapX(rnd() * w);
      var by = atmoWrapY(rnd() * h);
      var br = rBase * (0.35 + rnd() * 1.15);
      var balpha = 0.1 + rnd() * 0.32;
      var bcol = rnd() > 0.7 ? hex2 : hex;
      var g = ctx.createRadialGradient(bx, by, 0, bx, by, br);
      g.addColorStop(0, cssColor(bcol, balpha));
      g.addColorStop(0.62, cssColor(bcol, balpha * 0.55));
      g.addColorStop(0.88, cssColor(bcol, balpha * 0.16));
      g.addColorStop(1, cssColor(bcol, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  R.drawAtmosSample = function (canvas, style, hex, hex2) {
    canvas.width = 160;
    canvas.height = 160;
    var c = canvas.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, 160, 160);
    var bg = c.createLinearGradient(0, 0, 160, 160);
    bg.addColorStop(0, '#243042');
    bg.addColorStop(1, '#0b0e14');
    c.fillStyle = bg;
    c.fillRect(0, 0, 160, 160);
    c.save();
    c.scale(2, 2);
    drawAtmosLayer(c, {
      type: 'atmos',
      style: style,
      hex: hex || '#2cc7d8',
      hex2: hex2 || '#ffffff',
      density: 55,
      size: 45,
      angle: style === 'rain' ? 78 : -32,
      seed: 20261224
    }, { w: 80, h: 80 });
    c.restore();
  };

  _.drawAtmosLayer = drawAtmosLayer;
})();
