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
    trophy: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAGAAAABgCAYAAADimHc4AAAAAXNSR0IArs4c6QAAClpJREFUeF7tXQ2sXEUVPuduXx8x2t+07py72/KQJgZ/4k+liom2qFAMqMhPwB9iMQFrQaRilKgRIyKGCg1UVIyIgojUSgVEqSGiBAnRiho0LcW8trs7s339ocXY91733XvcIbv18Xrn/uzO3d2+vZO8bPJ25pwz33fPzNyZc2YRstJVBLCr2jPlkBHQ5YcgIyAjoMsIdFl9VzygXC7PZ2YCgPld7n9T/X5ElIVCYX+n7ekYAVLKlcz8HkT8GADkO93RmPqqzHwPIj5GRL+N2aataqkTUK1Wz2bmy5j5nLYs7XBjRHwIEe/I5/MPp6k6VQKklHcDgH7ij+dyDxF9PK0OpEZApVK5CRGvScvwTspFxLuEEKvS0JkKAZVK5WJEvDcNg7slk5m/5rrudbb1WydgZGQkX6vVnkDEk20b2wPylhLRVpt2WCegUqnciohXhhnJzGVEfIqZ/2WzM63KQsRTmPkdiFiIkHEHEV3eqp6gdtYJkFKqsGVmWq5sAxQp5dXMvDaEiDFEXCSE2GtDn5ZglYBKpfIWRDS6KCJeKITYaMv4NOSUy+U3OY7zewCYE/jEIq4RQtxuS7dVApRSFzDz/QbjriWiG20ZnqYc7QkAcHOQDma+3XXdNbb0WyUgzPDj4elvgqqU0nPCPw0e8KAQ4oM9SUClUrkOEb8aZJzneSuKxeLjtgxPW46Ukg06HieiFbb0W/WAjIDktGQEGDDrKQ9obqgBwEnMXKxPULOScj2NhqCwro8BwE5E3BF3Iy/SA6SUPwWAjyQFfGr9PiHgZd1m5p+7rntRGHahBEgpPwsAt7QLvm7fjwQ0cLuFiNaaMDQSsHv37tfMmDHjeRvg9zkBuvvnE9GmwGWtCWAp5acA4LsZAVYQuIGIvpSUgF8CwLlW1Pf3EKQh/DURnZ2IAKXUQ8wc2AgAwl6olk/3F7GQhzKw74j4sBAi8EjWOAeEHScODg7Onj9//otTDennF7H9+/fPGh8fP2Qgx3isaSRAKXUbM19hELiSiB7NCPg/AlLKMwEgMJICETcIIQLPSIwEVKvVr/u+/+UgAkx7+v3sAWF9dxzn+nw+/5VEc0ClUnkfIm4xeMCjRLQy84CXeYB++rUXHFOY+QzXdX+XiABmHlRKHQCAVwQ0fNHzvFOKxWJl8nf96gH6HHxiYmK7YYvmsBBiHiKOJyJAV1ZK/YKZzzN4wTFr234loFqtXuv7/g2BACNuEkKcb1o5hW5FKKVW6xMgg+BDvu8vc11XM/9S6UcCRkZGXlmr1Z4xRYHoAAUhxIaWCDhw4MDssbGxfwDAIoOAW4noqn4moFqtXun7/q0GfPTu6GuJaFdLBOhGUspvAsAXDQI8Zj7Vdd2/9qsHSCl1399swGcjEV1oAl//P3I7ulqtvsH3fe0FgQUR90xMTFxaLBYf6achaO/evaJWq90HAO8KAfgSItLxscYSSUDDC9YBwOfCBNXn7Mt1zH8/nAkDwDXMvDkikGszEUXupcUiYOfOnWLmzJlPAsBQGAn6Ba1PCAjc85mEzUHf91cUCoW/RTy00UPQpAl2jX6ljhJo+r7PDmSuJqL1cbCK5QFNQVLKbwOA8XQnTGEfEXAzEUUN10ehSkSAbqWU+iEzXxqH3cl1+oGAetzonUKITybBJjEBDRLuZOZECQvTnQBE/JEQIvGD2RIBjTX/RYioj9leH4fxaUzAs8z8Ddd19ZI0cWmZAK2pVCrNy+VynwYA7Q0n9dMcoNNafd//gX4LLhaLetOypdIWAZM16rQkALgKEZcFWTKNPKAEAOuIyLT9kIgIawQ0hqUsODcR/DG2IpLI66etiCS4hNW16gFKKf2KfpNB4Vmdyj5vF5zh4eE5g4ODLxjkPEBEH25XR7O9VQKklDqh+SdBxjHzxa2uFGx1Nq6cRprSM4Z+rHNd9/NxZUXVs03AGQBwTLSENsL3/dWFQuF7UQb1wvdSyg8BwAMGW1YTkbV+WCVgz549b/Q87+8Gw4+nHLGwoOQzicgUrJD4+bFNwKs9z6sGWYGI9wkh9FK154tS6mfMHBhWPjExcfKiRYv+basTVgnQRoVkloyNj4/PHRoa0sd0PVuGh4dPaEzAJwQZSURWMbMqrEHAjwHgEoMX9HyecESqrdUVkMbIOgFKqbPq58SPGB7xu4kokJxecQkppV7FBV5P4/v+qkKhcJdNW60T0PCCMgC4QYb6vn9OoVBI9RKkVgEqlUrLc7mczpIPLIg4JITY2ar8wFHBprCmrLALO5j56cOHD797yZIlgZFiadgTV6ZS6lfM/AFDfav5wU0dqXhAxDCkdV9PRIHBqnHBsl1PSqlv9jJGMKR1yUgqBDSGIZ0TFfbKfi4RbbYNZCvy9NUEAHA/M7/O0P7ZgYGB0xYsWPCfVuSHtUmNgGq1errv+4+FjKeHcrnc0oULF1pLBGwVHKWUPlQxgQ+IuEoIYXXyTXUIagoPW1E06pSIyBT22CqeidpFgR+W35VIkWlityHEJKNcLr/dcZynwnTUY+f/VI+df2eadphk13MgnqznQJwWOkQgni6EMK6M2rU7tSGoaZhS6kZm/kKEoQc9z1tZLBafbrdDcdqXSqVluVxOJ1QEXsp0dHhA/JYQwhQXG0dVZJ3UCWhMyPoSpwsirQFYS0RWMvNNusLuNJrSJjKwNkZ/Iqt0hIAGCX8BgLdGWdS4zO87RKTvqLBWpJQfRcQ1+nK+GEK3EtHSGPXartIxAhok6OiBuXGsZuYtuVxuw+jo6BNDQ0MH47SZWmfbtm2vmjNnznLP865ARH1WEae8UD9wnxenoo06HSUgiSc0O8fMRwBgKyLq+eEPALDdcZzd+Xz+v5MB2LFjx+CsWbMKR44cKeZyufcCgJ7YTzXkuJmw69iTf3SescFiUhkRWSVxxemr5ncDgL5aTN9htCBuw6B6juN8Jp/P39aOjFbadtwDmkbq7Qod1NTtG3aZ+XkNvhDiN60A2G6brhGgDS+XywXHcfTxn/7LtduZhO29+jJ0ve/76wuFgt697UrpKgGTvOFtzKxJaPtmrpgo3ouI64UQf45ZP7VqPUHAJCLeDwA6L/k8Zp5ts9eIqC/S0BuEOm/XdGBkU2UsWT1FQNPiUqnk5nK5l4iISIKL08k/atA9z9s0NbM/TuO06/QkAZM7vW/fPnd0dHSJ4zj6OvwljUnbtM2tJ9LtiPic53nP6U/XdXUwbc+WnidgKnJhx4ZpHZqkyV5GQJroxpCdERADpDSrZASkiW4M2RkBMUBKs0pGQJroxpCdERADpDSrZASkiW4M2R0loJHWqu8f0ocjJ8awr5NVdMjhFts/UxXVgY4SoJR6sNd/1LPTL3MdI0ApdSIzD0c9Eb3wfRpBuKZ+dYwAKaU+kNcH88dDsf6ThV0nYNeuXXMHBgZaTunvJGu1Wm3e4sWLTWmqVk3pmAdoq6WU369/XGa1B5aFTds5oIlTuVz+hOM4+uClrUN0y7hrcXsRcWOnf2qxox6QAmjHvciMgC5TmBGQEdBlBLqsPvOAjIAuI9Bl9f8D4F3mnXSWWIwAAAAASUVORK5CYII=',
    bell: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAGAAAABgCAYAAADimHc4AAAAAXNSR0IArs4c6QAABiVJREFUeF7tnF2IVVUUx9c6d6YZnVJxGLtnn3stgqiciJJKlCCFLHozwkCKaIgK86USffAlo4cga+pBQxLSICI0giDEIFCIpkixhCYmpojpevZ2xsxpCIWZc8/KHSOE+LHvPXudfY7uA/M0a/3XWv/f3dx7vjaCP5w6gE6r++LgATj+EHgAHoBjBxyX9yvAA3DsgOPyfgV4AI4dcFzerwAPoD0HiOi648ePr5iamjrS39//T3sq7rNKtwJOnTpVn56e3k5EqwFgzqyFQ0EQvFGtVr9wb2lrHZQKwPj4+F3NZvPYpUYkoteiKNramgVuo0sDYGRk5IZ58+aNAsCNl7FsChGXh2H4s1tbzauXBoCU8h0AeMlgtHeFEC8bxBUipEwAfgCAuw1c+1EIcY9BXCFCygSATB0TQpRmrkI3Gsex/iQ/jIjrAeAmUwCIKNM03UVEX9ZqtW9N81zEFQ6AUmoJET0FAGsA4I6spmgYRLSfiPZEUfRNVj3b+YUBEMfxakR8EgC0+RXbg2o9ItqLiLuFEAc49NvRdA5gdHS0a+7cuYOI+GI7A7SZswsAtggh/mwz31qaUwBxHC9FxLcBYKW1icyFjiHiljAM95un2I90BkAptZaIdgBAn/2xzBVdnz07ATBr/l5zm3gjXULIHUDRzD+P1hWEXAFIKR8DgM94P8/tq7uAkBuARqMRVSqVrwDg9vYtYs9sEtGDeZ4v5AZASvkhADzNbmH2AgeEEI9mlzFTyAWAUmoDEW03a6kQURuFEIN5dMIOQCnVR0RHAaCWx0CWaowDwP1CiD8s6V1SJg8Am4joTe5BbOsT0bYoijbb1r1QjxWAvszQ09Ojr+NnvqjGbcRF9M8kSbJs8eLFP3HWZgUgpXwBAHZyDsCsvVMIoS+Fsx3cAPR1ltx+Udh2iYhkdO4uv23d/+uxAThx4sSiNE31l1mpjyAIller1e+4hmADoJQaIKIPuBrPSxcRN4Vh+BZXPU4AnxLR41yN56j7uRBC351jOdgASCm/B4D7WLrOURQRh8MwvJOrJCeAEQC4javxHHWnhBDzueqxAVBK6ZvhIVfjeep2dXXN7+3tneKoyQZASqmfWO7haDpvTUTs53rckROA8YNUeRvaar1ms7mqXq8fajXPJN4DMHDJAzAwiTPEA+B010DbAzAwiTPEA+B010DbAzAwiTPEA+B010DbAzAwiTPEA+B010DbAzAwiTPEA+B010DbAzAwiTPEA+B010DbAzAwiTPEA+B010DbAzAwiTOkdACUUjcT0e+cpuSpnabpQK1W28NRk+WGTKPRWFmpVA5yNOxCk/PNGRYAcRzvyPm9X1YunI+mWAcwMTFxa5IkeksAp6+f2iaCiE+EYbjPuq5NQSLqUkrpbcMesqlbFK3Ozk7R19enbPZjdQVIKfW7v2ttNlgwrbPd3d3hwoUL/7bVlxUAJ0+eDGdmZl4HgGdtNVZUHf19kCTJmnq9/quNHjMDaDQaczo6Og4S0TIbDZVEY+j06dOP2NguMzMAKaXeYuajkhhnrU0i2hxF0basgpkBxHG8FRFfzdpICfMPCSFWZe07M4Ci7v2Q1Zgr5Z97+2d9rVbL/P5bZgC6UaVUTETiSk1fRf8vznfAeVOvgZ+g/42qfwUBgD4ps7I5rJUVcB6C3nAvSZJFV9En/cJR/gKA0Xq9ftbWjFYB2GrqWtLxABzTLiwAfUnbljdcL1fY6K+wAOI4XoeIH2cdkojei6JoQ1YdrvzCApBSPgAAX2cdPAiCddVq9ZOsOlz5hQUwNjZ2S2dn529ZByeipVEU6R1bCnkUFsDsVje/tLJp90UcHgOAJUKIM4V0X59XFLUx3ZeU8jkAeD9Dj88LIfQ2xYU9Cg1Au6aU2k1Ez7TqICLuCcNwoNW8vOMLD2B2Jej9pV9pwZxBIcTGFuKdhZYCgHYnjuMViKivv6+4jFtDRLQpiqIhZ462WLg0APRcw8PD1y9YsGBtEAT3EpHeiUX/HUbEw2maHpmcnNxn4y5Vix5mCi8VgEyTFjTZA3AMxgPwABw74Li8XwEegGMHHJf3K8ADcOyA4/J+BXgAjh1wXN6vAA/AsQOOy/8LuTZMf4Y53aQAAAAASUVORK5CYII='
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
    var rad = Math.max(0, Number(L.radius) || 0);
    c.translate(L.x, L.y);
    c.rotate(((L.rot || 0) * Math.PI) / 180);
    if (rad > 0) {
      var rr = Math.min(rad, Math.abs(w) / 2, Math.abs(h) / 2);
      c.save();
      c.beginPath();
      roundRect(c, -w / 2, -h / 2, w, h, rr);
      c.clip();
    }
    c.scale(L.flipX ? -1 : 1, L.flipY ? -1 : 1);
    c.drawImage(rec.el, -w / 2, -h / 2, w, h);
    if (rad > 0) c.restore();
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

  function fadeGradientFor(c, L, r, side) {
    var k = Math.max(0, Math.min(100, L.fade.size)) / 100;
    var g;
    if (side === 'left') {
      g = c.createLinearGradient(r.x, 0, r.x + r.w * k, 0);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, 'rgba(0,0,0,1)');
    } else if (side === 'right') {
      g = c.createLinearGradient(r.x + r.w, 0, r.x + r.w * (1 - k), 0);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, 'rgba(0,0,0,1)');
    } else if (side === 'top') {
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

  /* ---------- 图片蒙版图层：开启「作为图片蒙版」的图片图层用自身透明通道裁剪目标图层 ---------- */
  var layerMaskCache = {};
  var layerMaskKeys = [];

  function layerMaskCanvas(L, doc) {
    var key = [L.srcId, Math.round(L.x), Math.round(L.y), Math.round((Number(L.sx) || 1) * 1000),
      Math.round((Number(L.sy) || 1) * 1000), Math.round(L.rot || 0), L.flipX ? 1 : 0, L.flipY ? 1 : 0,
      L.maskInvert ? 1 : 0, doc.w, doc.h].join('|');
    if (Object.prototype.hasOwnProperty.call(layerMaskCache, key)) return layerMaskCache[key];
    var rec = M.imgOf(L.srcId);
    if (!rec || !rec.el) return null;
    var base = makeCanvas(doc.w, doc.h);
    var bc = base.getContext('2d');
    bc.setTransform(1, 0, 0, 1, 0, 0);
    bc.clearRect(0, 0, doc.w, doc.h);
    bc.save();
    bc.imageSmoothingEnabled = true;
    paintImage(bc, L, rec);
    bc.restore();
    var out = base;
    if (L.maskInvert) {
      out = makeCanvas(doc.w, doc.h);
      var oc = out.getContext('2d');
      oc.setTransform(1, 0, 0, 1, 0, 0);
      oc.clearRect(0, 0, doc.w, doc.h);
      oc.fillStyle = '#ffffff';
      oc.fillRect(0, 0, doc.w, doc.h);
      oc.globalCompositeOperation = 'destination-out';
      oc.drawImage(base, 0, 0);
      oc.globalCompositeOperation = 'source-over';
    }
    layerMaskCache[key] = out;
    layerMaskKeys.push(key);
    while (layerMaskKeys.length > 16) {
      var oldKey = layerMaskKeys.shift();
      if (oldKey !== key) delete layerMaskCache[oldKey];
    }
    return out;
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

  function drawImageLayer(ctx, L, doc, slot) {
    var rec = M.imgOf(L.srcId);
    if (!rec) return;
    var layerMasks = slot ? M.maskLayersFor(slot, L) : [];
    var needLayerMask = layerMasks.length > 0;

    var filter = buildFilter(L);
    var grain = Math.max(0, Math.min(100, Number(L.grain) || 0));
    var vig = Math.max(0, Math.min(100, Number(L.vignette) || 0));
    var fadeSides = L.fade ? M.fadeSides(L) : null;
    var fading = !!(fadeSides && (fadeSides.left || fadeSides.right || fadeSides.top || fadeSides.bottom) && L.fade.size > 0);
    var maskOn = imageMaskOn(L);
    var vis = (fading || maskOn) ? visibleRect(L, doc) : null;
    var needFade = fading && !!vis;
    var needMask = maskOn && !!vis;

    if (!filter && !grain && !vig && !needFade && !needMask && !needLayerMask) {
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
      var fadeList = [];
      if (fadeSides.left) fadeList.push('left');
      if (fadeSides.right) fadeList.push('right');
      if (fadeSides.top) fadeList.push('top');
      if (fadeSides.bottom) fadeList.push('bottom');
      tc.save();
      tc.globalCompositeOperation = 'destination-in';
      for (var fsi = 0; fsi < fadeList.length; fsi++) {
        tc.fillStyle = fadeGradientFor(tc, L, vis, fadeList[fsi]);
        tc.fillRect(0, 0, doc.w, doc.h);
      }
      tc.restore();
    }
    if (needLayerMask) {
      for (var lmi = 0; lmi < layerMasks.length; lmi++) {
        var lmc = layerMaskCanvas(layerMasks[lmi], doc);
        if (!lmc) continue;
        tc.save();
        tc.globalCompositeOperation = 'destination-in';
        tc.imageSmoothingEnabled = true;
        tc.drawImage(lmc, 0, 0);
        tc.restore();
      }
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

  /* ---------- 氛围装饰图层：光斑 / 星尘 / 光带 / 暗角 / 柔光 / 光格 / 光环 / 星轨 ---------- */
  function seededRand(seed) {
    var s = (Number(seed) || 1) >>> 0;
    return function () {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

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
      // 作为图片蒙版使用的图层不直接绘制自身，只在绘制其目标图层时作为透明遮罩生效
      if (!L.asMask) drawImageLayer(ctx, L, doc, opts && opts.slot);
    } else if (L.type === 'border') {
      // 导出背景时，贴合图标的边框向内补画 1px（缩在图标下方），避免程序缩放取整产生漏光缝隙
      var lip = (opts && opts.borderInset > 0 && M.borderFitsIcon(L, doc)) ? (Number(opts.borderInset) || 0) : 0;
      drawBorderLayer(ctx, L, lip);
    } else if (L.type === 'line') {
      drawLineLayer(ctx, L);
    } else if (L.type === 'backdrop') {
      drawBackdropLayer(ctx, L);
    } else if (L.type === 'atmos') {
      drawAtmosLayer(ctx, L, doc);
    } else if (L.type === 'deco') {
      drawDecoLayer(ctx, L, doc);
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
    var psopt = { slot: { layers: layers } };
    for (var i = 0; i < layers.length; i++) {
      if (layers[i] && layers[i].visible) drawLayer(fctx, layers[i], doc, psopt);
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
    var dopt = { borderInset: opts && opts.borderInset, slot: slot };
    for (var i = 0; i < layers.length; i++) {
      if (layers[i].visible) drawLayer(ctx, layers[i], doc, dopt);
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

    // 选中的图片蒙版图层：编辑视图里半透明显示自身轮廓，方便定位与调整遮挡范围（导出不包含）
    if (L.type === 'image' && L.asMask && L.visible) {
      var mrec = M.imgOf(L.srcId);
      if (mrec && mrec.el) {
        ctx.save();
        ctx.globalAlpha = 0.32;
        paintImage(ctx, L, mrec);
        ctx.restore();
      }
    }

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
})();
