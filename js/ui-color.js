/* ===== SNH Backdrop Studio · 交互与界面 · 取色器 / 渐变色标 / 吸管 / 页面快照 ===== */
(function () {
  'use strict';

  var SNH = window.SNH;
  var M = SNH.model;
  var R = SNH.render;
  var _ = (SNH._ui = SNH._ui || {});
  var autosave = _.autosave;
  var clamp = _.clamp;
  var commit = _.commit;
  var els = _.els;
  var h = _.h;
  var refreshLayers = _.refreshLayers;
  var schedulePaint = _.schedulePaint;
  var syncers = _.syncers;

  /* ---------- 颜色工具 / 自定义颜色面板 ---------- */
  function parseHex6(v) {
    var s = String(v || '').trim();
    if (s && s[0] !== '#') s = '#' + s;
    if (/^#[0-9a-fA-F]{3}$/.test(s)) {
      s = '#' + s[1] + s[1] + s[2] + s[2] + s[3] + s[3];
    }
    if (!/^#[0-9a-fA-F]{6}$/.test(s)) return null;
    return s.toLowerCase();
  }

  function hexToRgb(hex) {
    var h = parseHex6(hex) || '#ffffff';
    return {
      r: parseInt(h.slice(1, 3), 16),
      g: parseInt(h.slice(3, 5), 16),
      b: parseInt(h.slice(5, 7), 16)
    };
  }

  function rgbToHsv(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var max = Math.max(r, g, b);
    var min = Math.min(r, g, b);
    var d = max - min;
    var h = 0;
    if (d !== 0) {
      if (max === r) h = ((g - b) / d) % 6;
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
      if (h < 0) h += 360;
    }
    return { h: h, s: max === 0 ? 0 : d / max, v: max };
  }

  function hsvToHex(h, s, v) {
    h = ((h % 360) + 360) % 360;
    s = clamp(s, 0, 1);
    v = clamp(v, 0, 1);
    var c = v * s;
    var x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    var m = v - c;
    var r = 0, g = 0, b = 0;
    if (h < 60) { r = c; g = x; }
    else if (h < 120) { r = x; g = c; }
    else if (h < 180) { g = c; b = x; }
    else if (h < 240) { g = x; b = c; }
    else if (h < 300) { r = x; b = c; }
    else { r = c; b = x; }
    return '#' + toHex2((r + m) * 255) + toHex2((g + m) * 255) + toHex2((b + m) * 255);
  }

  function setColorField(el, hex) {
    var h6 = parseHex6(hex) || '#ffffff';
    el.dataset.color = h6;
    var fill = el.querySelector('.color-fill');
    if (fill) fill.style.background = h6;
    else el.style.background = h6;
  }

  var cpState = null;

  function closeColorPicker() {
    if (!cpState) return;
    var st = cpState;
    cpState = null;
    if (st.pop && st.pop.parentNode) st.pop.parentNode.removeChild(st.pop);
    document.removeEventListener('pointerdown', st.onDocDown, true);
    document.removeEventListener('keydown', st.onKeyDown, true);
    window.removeEventListener('resize', st.onResize, true);
    window.removeEventListener('scroll', st.onScroll, true);
  }

  function openColorPicker(anchor, initialHex, opts) {
    closeColorPicker();
    opts = opts || {};
    var hex0 = parseHex6(initialHex) || '#ffffff';
    var rgb0 = hexToRgb(hex0);
    var hsv = rgbToHsv(rgb0.r, rgb0.g, rgb0.b);
    var curHex = hex0;

    var pop = h('div', 'cp-pop');
    pop.setAttribute('role', 'dialog');

    var sv = h('div', 'cp-sv');
    var dot = h('div', 'cp-sv-dot');
    sv.appendChild(dot);
    pop.appendChild(sv);

    var row = h('div', 'cp-row');
    var preview = h('span', 'cp-preview');
    row.appendChild(preview);
    var hue = document.createElement('input');
    hue.type = 'range';
    hue.className = 'cp-hue';
    hue.min = 0;
    hue.max = 360;
    hue.step = 1;
    row.appendChild(hue);
    var eye = makeEyedropBtn('吸管取色（可拾取画布之外的颜色）');
    eye.className = 'mini eyedrop-btn cp-eyedrop';
    row.appendChild(eye);
    pop.appendChild(row);

    var hexRow = h('div', 'cp-hexrow');
    hexRow.appendChild(h('label', null, 'HEX'));
    var hexInput = document.createElement('input');
    hexInput.type = 'text';
    hexInput.className = 'text mono cp-hex';
    hexInput.spellcheck = false;
    hexInput.maxLength = 7;
    hexRow.appendChild(hexInput);
    pop.appendChild(hexRow);

    document.body.appendChild(pop);

    var st = {
      anchor: anchor,
      pop: pop,
      onDocDown: null,
      onKeyDown: null,
      onResize: null,
      onScroll: null
    };
    cpState = st;

    function syncUI(keepHexInput) {
      curHex = hsvToHex(hsv.h, hsv.s, hsv.v);
      sv.style.backgroundColor = 'hsl(' + Math.round(hsv.h) + ', 100%, 50%)';
      dot.style.left = (hsv.s * 100) + '%';
      dot.style.top = ((1 - hsv.v) * 100) + '%';
      preview.style.background = curHex;
      hue.value = Math.round(hsv.h);
      if (!keepHexInput || document.activeElement !== hexInput) hexInput.value = curHex;
    }

    function applyCurrent(commit) {
      syncUI(true);
      if (typeof opts.onLive === 'function') opts.onLive(curHex);
      if (commit && typeof opts.onCommit === 'function') opts.onCommit(curHex);
    }

    function setFromHex(v, commit) {
      var h6 = parseHex6(v);
      if (!h6) return false;
      var c = hexToRgb(h6);
      var nh = rgbToHsv(c.r, c.g, c.b);
      hsv.h = nh.h;
      hsv.s = nh.s;
      hsv.v = nh.v;
      curHex = h6;
      applyCurrent(commit);
      return true;
    }

    var svDrag = false;
    function svFromEvent(e) {
      var r = sv.getBoundingClientRect();
      hsv.s = clamp((e.clientX - r.left) / Math.max(1, r.width), 0, 1);
      hsv.v = 1 - clamp((e.clientY - r.top) / Math.max(1, r.height), 0, 1);
      applyCurrent(false);
    }
    sv.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      e.stopPropagation();
      svDrag = true;
      try { sv.setPointerCapture(e.pointerId); } catch (err) { /* 忽略 */ }
      svFromEvent(e);
    });
    sv.addEventListener('pointermove', function (e) {
      if (!svDrag) return;
      svFromEvent(e);
    });
    function svEnd(e) {
      if (!svDrag) return;
      svDrag = false;
      try { sv.releasePointerCapture(e.pointerId); } catch (err) { /* 忽略 */ }
      if (typeof opts.onCommit === 'function') opts.onCommit(curHex);
    }
    sv.addEventListener('pointerup', svEnd);
    sv.addEventListener('pointercancel', svEnd);

    hue.addEventListener('input', function () {
      hsv.h = parseFloat(hue.value) || 0;
      applyCurrent(false);
    });
    hue.addEventListener('change', function () {
      if (typeof opts.onCommit === 'function') opts.onCommit(curHex);
    });

    hexInput.addEventListener('focus', function () { hexInput.select(); });
    hexInput.addEventListener('change', function () {
      if (!setFromHex(hexInput.value, true)) hexInput.value = curHex;
    });
    hexInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') hexInput.blur();
    });

    eye.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      closeColorPicker();
      startEyedropper(function (hex) {
        if (typeof opts.onLive === 'function') opts.onLive(hex);
        if (typeof opts.onCommit === 'function') opts.onCommit(hex);
      });
    });

    st.onDocDown = function (e) {
      if (cpState !== st) return;
      var t = e.target;
      if (pop.contains(t)) return;
      if (anchor.contains(t)) return;
      closeColorPicker();
    };
    st.onKeyDown = function (e) {
      if (e.key === 'Escape' || e.key === 'Esc') {
        e.preventDefault();
        e.stopPropagation();
        closeColorPicker();
      }
    };
    st.onResize = function () { closeColorPicker(); };
    st.onScroll = function (e) {
      if (pop.contains(e.target)) return;
      closeColorPicker();
    };
    document.addEventListener('pointerdown', st.onDocDown, true);
    document.addEventListener('keydown', st.onKeyDown, true);
    window.addEventListener('resize', st.onResize, true);
    window.addEventListener('scroll', st.onScroll, true);

    syncUI(false);

    var pr = pop.getBoundingClientRect();
    var ar = anchor.getBoundingClientRect();
    var left = ar.right + 8;
    if (left + pr.width > window.innerWidth - 8) left = ar.left - pr.width - 8;
    if (left < 8) left = Math.max(8, window.innerWidth - pr.width - 8);
    var top = ar.top;
    if (top + pr.height > window.innerHeight - 8) top = window.innerHeight - pr.height - 8;
    if (top < 8) top = 8;
    pop.style.left = Math.round(left) + 'px';
    pop.style.top = Math.round(top) + 'px';
  }

  function bindColorField(btn, value, opts) {
    if (!btn.querySelector('.color-fill')) btn.appendChild(h('span', 'color-fill'));
    setColorField(btn, value);
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      if (cpState && cpState.anchor === btn) {
        closeColorPicker();
        return;
      }
      openColorPicker(btn, btn.dataset.color || '#ffffff', opts || {});
    });
  }

  function makeColorField(value, opts) {
    var btn = h('button', 'color-field');
    btn.type = 'button';
    btn.title = '点击选择颜色（面板内可用吸管取色）';
    btn.setAttribute('aria-label', '选择颜色');
    bindColorField(btn, value, opts);
    return btn;
  }

  /* ---------- 页面快照（吸管可拾取画布之外的界面颜色） ---------- */
  function parseCssColor(str) {
    if (!str) return null;
    var s = String(str).trim().toLowerCase();
    if (s === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };
    var m = s.match(/^rgba?\(([^)]+)\)$/);
    if (m) {
      var parts = m[1].split(',');
      var r = parseFloat(parts[0]);
      var g = parseFloat(parts[1]);
      var b = parseFloat(parts[2]);
      var a = parts.length > 3 ? parseFloat(parts[3]) : 1;
      if (isNaN(r) || isNaN(g) || isNaN(b)) return null;
      return { r: clamp(r, 0, 255), g: clamp(g, 0, 255), b: clamp(b, 0, 255), a: isNaN(a) ? 1 : clamp(a, 0, 1) };
    }
    if (s[0] === '#') {
      var hx = s.slice(1);
      if (hx.length === 3 || hx.length === 4) {
        hx = hx[0] + hx[0] + hx[1] + hx[1] + hx[2] + hx[2] + (hx.length === 4 ? hx[3] + hx[3] : '');
      }
      if (hx.length === 6 || hx.length === 8) {
        var r2 = parseInt(hx.slice(0, 2), 16);
        var g2 = parseInt(hx.slice(2, 4), 16);
        var b2 = parseInt(hx.slice(4, 6), 16);
        var a2 = hx.length === 8 ? parseInt(hx.slice(6, 8), 16) / 255 : 1;
        if (!isNaN(r2) && !isNaN(g2) && !isNaN(b2)) return { r: r2, g: g2, b: b2, a: a2 };
      }
    }
    return null;
  }

  function cssColorStr(c) {
    if (!c) return 'rgba(0,0,0,0)';
    return 'rgba(' + Math.round(c.r) + ',' + Math.round(c.g) + ',' + Math.round(c.b) + ',' + c.a + ')';
  }

  function splitTopLevel(str, sep) {
    var out = [];
    var depth = 0;
    var cur = '';
    for (var i = 0; i < str.length; i++) {
      var ch = str[i];
      if (ch === '(') depth++;
      else if (ch === ')') depth = Math.max(0, depth - 1);
      if (ch === sep && depth === 0) {
        out.push(cur);
        cur = '';
      } else {
        cur += ch;
      }
    }
    if (cur.trim()) out.push(cur);
    return out;
  }

  function parseGradientStops(args) {
    var stops = [];
    for (var i = 0; i < args.length; i++) {
      var arg = String(args[i]).trim();
      var cm = arg.match(/^(rgba?\([^)]*\)|#[0-9a-fA-F]{3,8}|transparent)/i);
      if (!cm) continue;
      var col = parseCssColor(cm[1]);
      if (!col) continue;
      var rest = arg.slice(cm[0].length).trim();
      var pm = rest.match(/^(-?[\d.]+)%$/);
      stops.push({ col: col, pos: pm ? parseFloat(pm[1]) / 100 : null });
    }
    if (!stops.length) return null;
    if (stops[0].pos == null) stops[0].pos = 0;
    if (stops[stops.length - 1].pos == null) stops[stops.length - 1].pos = 1;
    var k = 0;
    while (k < stops.length) {
      if (stops[k].pos == null) {
        var s0 = k - 1;
        var s1 = k;
        while (s1 < stops.length && stops[s1].pos == null) s1++;
        var p0 = stops[s0] ? stops[s0].pos : 0;
        var p1 = stops[s1] ? stops[s1].pos : 1;
        var n = s1 - s0;
        for (var q = k; q < s1; q++) {
          stops[q].pos = p0 + (p1 - p0) * (q - s0) / n;
        }
        k = s1;
      } else {
        k++;
      }
    }
    return stops;
  }

  function addStops(g, stops) {
    for (var i = 0; i < stops.length; i++) {
      try { g.addColorStop(clamp(stops[i].pos, 0, 1), cssColorStr(stops[i].col)); } catch (err) { /* 忽略非法色标 */ }
    }
  }

  function parseAngleDeg(v) {
    var m = String(v).trim().match(/^(-?[\d.]+)(deg|rad|turn|grad)$/i);
    if (!m) return 180;
    var n = parseFloat(m[1]);
    var u = m[2].toLowerCase();
    if (u === 'rad') return n * 180 / Math.PI;
    if (u === 'turn') return n * 360;
    if (u === 'grad') return n * 0.9;
    return n;
  }

  function paintGradientLayer(ctx, layer, rect) {
    var m = layer.match(/^(linear|radial)-gradient\((.*)\)$/i);
    if (!m) return false;
    var kind = m[1].toLowerCase();
    var args = splitTopLevel(m[2], ',');
    if (!args.length) return false;

    if (kind === 'linear') {
      var angleDeg = 180;
      var first = args[0].trim();
      if (/^to\s+/i.test(first)) {
        var dirs = first.replace(/^to\s+/i, '').trim().split(/\s+/);
        var hasL = dirs.indexOf('left') >= 0;
        var hasR = dirs.indexOf('right') >= 0;
        var hasT = dirs.indexOf('top') >= 0;
        var hasB = dirs.indexOf('bottom') >= 0;
        if (hasT && hasL) angleDeg = 315;
        else if (hasT && hasR) angleDeg = 45;
        else if (hasB && hasL) angleDeg = 225;
        else if (hasB && hasR) angleDeg = 135;
        else if (hasR) angleDeg = 90;
        else if (hasL) angleDeg = 270;
        else if (hasT) angleDeg = 0;
        else if (hasB) angleDeg = 180;
        args.shift();
      } else if (/^-?[\d.]+(deg|rad|turn|grad)$/i.test(first)) {
        angleDeg = parseAngleDeg(first);
        args.shift();
      }
      var stops = parseGradientStops(args);
      if (!stops) return false;
      var rad = angleDeg * Math.PI / 180;
      var dx = Math.sin(rad);
      var dy = -Math.cos(rad);
      var cx = rect.left + rect.width / 2;
      var cy = rect.top + rect.height / 2;
      var len = Math.abs(rect.width * dx) + Math.abs(rect.height * dy);
      var g = ctx.createLinearGradient(cx - dx * len / 2, cy - dy * len / 2, cx + dx * len / 2, cy + dy * len / 2);
      addStops(g, stops);
      ctx.fillStyle = g;
      ctx.fillRect(rect.left, rect.top, rect.width, rect.height);
      return true;
    }

    // radial-gradient(1200px 620px at 50% -10%, ...)
    var firstR = args[0].trim();
    var rsm = firstR.match(/^(-?[\d.]+)(px|%)?\s+(-?[\d.]+)(px|%)?\s+at\s+(-?[\d.]+)(%|px)?\s+(-?[\d.]+)(%|px)?$/i);
    if (!rsm) return false;
    var rx = parseFloat(rsm[1]) * (rsm[2] === '%' ? rect.width / 100 : 1);
    var ry = parseFloat(rsm[3]) * (rsm[4] === '%' ? rect.height / 100 : 1);
    if (!(rx > 0 && ry > 0)) return false;
    var rcx = rect.left + parseFloat(rsm[5]) * (rsm[6] === '%' ? rect.width / 100 : 1);
    var rcy = rect.top + parseFloat(rsm[7]) * (rsm[8] === '%' ? rect.height / 100 : 1);
    var rStops = parseGradientStops(args.slice(1));
    if (!rStops) return false;
    ctx.save();
    ctx.translate(rcx, rcy);
    ctx.scale(1, ry / rx);
    var rg = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    addStops(rg, rStops);
    ctx.fillStyle = rg;
    ctx.fillRect(-6000, -6000, 12000, 12000);
    ctx.restore();
    return true;
  }

  function pathRoundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    if (r > 0.5) {
      r = Math.min(r, w / 2, h / 2);
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
    } else {
      ctx.rect(x, y, w, h);
    }
    ctx.closePath();
  }

  function paintPageSnapshot() {
    var W = Math.max(1, window.innerWidth);
    var H = Math.max(1, window.innerHeight);
    var cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    var ctx = cv.getContext('2d');
    var bodyBg = parseCssColor(window.getComputedStyle(document.body).backgroundColor);
    ctx.fillStyle = bodyBg && bodyBg.a > 0 ? cssColorStr(bodyBg) : '#0a0c10';
    ctx.fillRect(0, 0, W, H);

    function paintEl(el) {
      if (!el || el.nodeType !== 1) return;
      var tag = el.tagName;
      if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'LINK' || tag === 'HEAD' || tag === 'META' || tag === 'TITLE') return;
      if (el.classList && (el.classList.contains('eyedrop-overlay') || el.classList.contains('cp-pop'))) return;
      var cs = window.getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || cs.visibility === 'collapse') return;
      var rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.right > 0 && rect.top < H && rect.left < W) {
        var r = parseFloat(cs.borderTopLeftRadius) || 0;
        var bg = parseCssColor(cs.backgroundColor);
        if (bg && bg.a > 0) {
          pathRoundRect(ctx, rect.left, rect.top, rect.width, rect.height, r);
          ctx.fillStyle = cssColorStr(bg);
          ctx.fill();
        }
        if (cs.backgroundImage && cs.backgroundImage !== 'none') {
          var layers = splitTopLevel(cs.backgroundImage, ',');
          for (var li = layers.length - 1; li >= 0; li--) {
            var layer = layers[li].trim();
            if (!layer || layer === 'none') continue;
            ctx.save();
            pathRoundRect(ctx, rect.left, rect.top, rect.width, rect.height, r);
            ctx.clip();
            paintGradientLayer(ctx, layer, rect);
            ctx.restore();
          }
        }
        var bw = parseFloat(cs.borderTopWidth) || 0;
        if (bw > 0 && cs.borderTopStyle !== 'none') {
          var bc = parseCssColor(cs.borderTopColor);
          if (bc && bc.a > 0) {
            ctx.save();
            ctx.lineWidth = bw;
            ctx.strokeStyle = cssColorStr(bc);
            var inset = bw / 2;
            pathRoundRect(ctx, rect.left + inset, rect.top + inset,
              Math.max(0, rect.width - bw), Math.max(0, rect.height - bw), Math.max(0, r - inset));
            ctx.stroke();
            ctx.restore();
          }
        }
        if (tag === 'CANVAS') {
          try { ctx.drawImage(el, rect.left, rect.top, rect.width, rect.height); } catch (err) { /* 忽略 */ }
        }
        if (el.children.length === 0) {
          var txt = (el.textContent || '').trim();
          if (txt && tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT' && tag !== 'OPTION') {
            var tc = parseCssColor(cs.color);
            if (tc && tc.a > 0) {
              ctx.save();
              pathRoundRect(ctx, rect.left, rect.top, rect.width, rect.height, r);
              ctx.clip();
              var fs = parseFloat(cs.fontSize) || 13;
              ctx.fillStyle = cssColorStr(tc);
              ctx.font = (cs.fontWeight || '400') + ' ' + fs + 'px ' + cs.fontFamily;
              ctx.textBaseline = 'middle';
              var align = cs.textAlign;
              var padL = parseFloat(cs.paddingLeft) || 0;
              var padR = parseFloat(cs.paddingRight) || 0;
              if (align === 'center') {
                ctx.textAlign = 'center';
                ctx.fillText(txt, rect.left + rect.width / 2, rect.top + rect.height / 2);
              } else if (align === 'right') {
                ctx.textAlign = 'right';
                ctx.fillText(txt, rect.right - padR, rect.top + rect.height / 2);
              } else {
                ctx.textAlign = 'left';
                ctx.fillText(txt, rect.left + padL, rect.top + rect.height / 2);
              }
              ctx.restore();
            }
          }
        }
      }
      if (!el.children || !el.children.length) return;
      for (var ci = 0; ci < el.children.length; ci++) paintEl(el.children[ci]);
    }
    paintEl(document.body);
    return cv;
  }

  /* ---------- 颜色吸管（放大镜取色） ---------- */
  var EYE_SPAN = 11;
  var EYE_CELL = 12;

  function toHex2(n) {
    var s = Math.max(0, Math.min(255, Math.round(n))).toString(16);
    return s.length < 2 ? '0' + s : s;
  }

  function makeEyedropBtn(title) {
    var btn = h('button', 'mini eyedrop-btn');
    btn.type = 'button';
    btn.title = title || '在画布或界面上移动鼠标吸管取色';
    btn.setAttribute('aria-label', '吸管取色');
    btn.innerHTML = '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path fill="currentColor" d="M20.7 3.3a2.4 2.4 0 0 0-3.4 0l-2.2 2.2-1-1a1 1 0 1 0-1.4 1.4l1 1-8.1 8.1-.6 4 4-.6 8.1-8.1 1 1a1 1 0 0 0 1.4-1.4l-1-1 2.2-2.2a2.4 2.4 0 0 0 0-3.4z"/></svg>';
    return btn;
  }

  function startEyedropper(onPick) {
    var slot = M.slot();
    var doc = M.canvasDoc(slot, M.doc());
    if (!doc) return;
    // 开启「预览通知」时，画面上的文字与图标也属于可见内容，吸管快照需一并绘制才能取到它们的颜色
    var snap = slot
      ? (M.state.view.preview ? R.buildNotice(M.doc(), slot, null) : R.compose(slot, doc, true))
      : null;
    if (!snap) {
      snap = document.createElement('canvas');
      snap.width = doc.w;
      snap.height = doc.h;
      var g = snap.getContext('2d');
      g.fillStyle = doc.bg;
      g.fillRect(0, 0, doc.w, doc.h);
    }
    var sctx = snap.getContext('2d');
    var pageSnap = paintPageSnapshot();
    var pctx = pageSnap.getContext('2d');

    var overlay = h('div', 'eyedrop-overlay');
    var tip = h('div', 'eyedrop-tip', '可拾取画布与界面任意位置颜色 · 单击确认 · 方向键微调取色点 · Esc / 右键取消');
    overlay.appendChild(tip);
    var reticle = h('div', 'eyedrop-reticle');
    overlay.appendChild(reticle);

    var loupe = h('div', 'eyedrop-loupe');
    var lcv = document.createElement('canvas');
    lcv.className = 'eyedrop-mag';
    lcv.width = EYE_SPAN * EYE_CELL;
    lcv.height = EYE_SPAN * EYE_CELL;
    loupe.appendChild(lcv);
    var info = h('div', 'eyedrop-info');
    var chip = h('span', 'eyedrop-chip');
    var hexEl = h('span', 'eyedrop-hex', '—');
    info.appendChild(chip);
    info.appendChild(hexEl);
    loupe.appendChild(info);
    overlay.appendChild(loupe);
    document.body.appendChild(overlay);
    document.body.classList.add('eyedrop-active');

    var lctx = lcv.getContext('2d');
    lctx.imageSmoothingEnabled = false;
    var active = true;
    var last = null;
    var pickPt = null;
    var swallowTimer = 0;

    function docPos(pt) {
      var rect = els.view.getBoundingClientRect();
      var v = M.state.view;
      return {
        x: (pt.x - rect.left - v.x) / v.scale,
        y: (pt.y - rect.top - v.y) / v.scale
      };
    }

    // 文档像素中心对应的屏幕坐标
    function clientForDoc(dx, dy) {
      var rect = els.view.getBoundingClientRect();
      var v = M.state.view;
      return {
        x: rect.left + v.x + (dx + 0.5) * v.scale,
        y: rect.top + v.y + (dy + 0.5) * v.scale
      };
    }

    function drawLoupe(src, px, py, sw, sh) {
      var span = EYE_SPAN;
      var cell = EYE_CELL;
      var full = span * cell;
      var half = Math.floor(span / 2);
      var x0 = px - half;
      var y0 = py - half;
      lctx.clearRect(0, 0, full, full);
      lctx.fillStyle = '#151a22';
      lctx.fillRect(0, 0, full, full);
      lctx.fillStyle = '#1d2530';
      for (var gy = 0; gy < span; gy++) {
        for (var gx = 0; gx < span; gx++) {
          if ((gx + gy) % 2 === 0) lctx.fillRect(gx * cell, gy * cell, cell, cell);
        }
      }
      var sx = Math.max(0, x0);
      var sy = Math.max(0, y0);
      var ex = Math.min(sw, x0 + span);
      var ey = Math.min(sh, y0 + span);
      if (ex > sx && ey > sy) {
        lctx.imageSmoothingEnabled = false;
        lctx.drawImage(src, sx, sy, ex - sx, ey - sy,
          (sx - x0) * cell, (sy - y0) * cell, (ex - sx) * cell, (ey - sy) * cell);
      }
      var cx = (px - x0) * cell;
      var cy = (py - y0) * cell;
      lctx.lineWidth = 3;
      lctx.strokeStyle = 'rgba(0, 0, 0, .85)';
      lctx.strokeRect(cx - 0.5, cy - 0.5, cell + 1, cell + 1);
      lctx.lineWidth = 1.5;
      lctx.strokeStyle = '#ffffff';
      lctx.strokeRect(cx - 0.5, cy - 0.5, cell + 1, cell + 1);
    }

    function placeLoupe(pt) {
      var lw = loupe.offsetWidth || 140;
      var lh = loupe.offsetHeight || 174;
      var ox = pt.x + 22;
      var oy = pt.y + 22;
      if (ox + lw > window.innerWidth - 8) ox = pt.x - lw - 22;
      if (oy + lh > window.innerHeight - 8) oy = pt.y - lh - 22;
      ox = Math.max(8, ox);
      oy = Math.max(8, oy);
      loupe.style.left = ox + 'px';
      loupe.style.top = oy + 'px';
    }

    function sampleAt(pt) {
      var cx = pt.x;
      var cy = pt.y;
      if (cx < 0 || cy < 0 || cx >= window.innerWidth || cy >= window.innerHeight) return null;
      var p = docPos(pt);
      var dpx = Math.floor(p.x);
      var dpy = Math.floor(p.y);
      var overEl = document.elementFromPoint(cx, cy);
      var insideDoc = overEl === els.view && dpx >= 0 && dpy >= 0 && dpx < doc.w && dpy < doc.h;
      var src, ctx2, px, py, sw, sh;
      if (insideDoc) {
        src = snap;
        ctx2 = sctx;
        px = dpx;
        py = dpy;
        sw = doc.w;
        sh = doc.h;
      } else {
        src = pageSnap;
        ctx2 = pctx;
        px = Math.floor(cx);
        py = Math.floor(cy);
        sw = pageSnap.width;
        sh = pageSnap.height;
      }
      if (px < 0 || py < 0 || px >= sw || py >= sh) return null;
      var data = ctx2.getImageData(px, py, 1, 1).data;
      var hex = '#' + toHex2(data[0]) + toHex2(data[1]) + toHex2(data[2]);
      return { src: src, px: px, py: py, sw: sw, sh: sh, hex: hex };
    }

    function updateAt(pt) {
      var s = sampleAt(pt);
      if (!s) {
        last = null;
        pickPt = null;
        loupe.style.display = 'none';
        reticle.style.display = 'none';
        return null;
      }
      last = s;
      pickPt = { x: pt.x, y: pt.y };
      drawLoupe(s.src, s.px, s.py, s.sw, s.sh);
      chip.style.background = s.hex;
      hexEl.textContent = s.hex.toUpperCase();
      loupe.style.display = '';
      placeLoupe(pt);
      reticle.style.display = 'block';
      reticle.style.left = pt.x + 'px';
      reticle.style.top = pt.y + 'px';
      return s;
    }

    function onMove(e) {
      if (!active) return;
      e.preventDefault();
      e.stopPropagation();
      updateAt({ x: e.clientX, y: e.clientY });
    }

    function onPickClick(e) {
      if (!active) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.button === 2) {
        close();
        return;
      }
      if (e.button !== undefined && e.button !== 0) return;
      // 单击确认当前取色点（用方向键微调过的取色点也在此确认）
      var pt = pickPt || { x: e.clientX, y: e.clientY };
      var s = updateAt(pt);
      if (!s || !s.hex) return;
      var hex = s.hex;
      close(true);
      if (typeof onPick === 'function') onPick(hex);
    }

    function onCtx(e) {
      if (!active) return;
      e.preventDefault();
      e.stopPropagation();
      close();
    }

    function onWheel(e) {
      if (!active) return;
      e.preventDefault();
      e.stopPropagation();
    }

    function onKey(e) {
      if (!active) return;
      if (e.key === 'Escape' || e.key === 'Esc') {
        e.preventDefault();
        e.stopPropagation();
        close();
        return;
      }
      // 方向键微调取色点：方向键 1px，Shift + 方向键 10px（画布内按文档像素，画布外按屏幕像素）
      var k = String(e.key || '').toLowerCase();
      if (k.indexOf('arrow') === 0) {
        e.preventDefault();
        e.stopPropagation();
        var step = e.shiftKey ? 10 : 1;
        var dx = k === 'arrowleft' ? -step : k === 'arrowright' ? step : 0;
        var dy = k === 'arrowup' ? -step : k === 'arrowdown' ? step : 0;
        if (!dx && !dy) return;
        if (!pickPt) {
          updateAt(clientForDoc(Math.floor(doc.w / 2), Math.floor(doc.h / 2)));
          if (!pickPt) return;
        }
        var cur = pickPt;
        var p = docPos(cur);
        var dpx = Math.floor(p.x);
        var dpy = Math.floor(p.y);
        var overEl = document.elementFromPoint(cur.x, cur.y);
        var insideDoc = overEl === els.view && dpx >= 0 && dpy >= 0 && dpx < doc.w && dpy < doc.h;
        var next;
        if (insideDoc) {
          next = clientForDoc(clamp(dpx + dx, 0, doc.w - 1), clamp(dpy + dy, 0, doc.h - 1));
        } else {
          next = {
            x: clamp(cur.x + dx, 0, Math.max(0, window.innerWidth - 1)),
            y: clamp(cur.y + dy, 0, Math.max(0, window.innerHeight - 1))
          };
        }
        updateAt(next);
        return;
      }
    }

    function blockMouse(e) {
      e.preventDefault();
      e.stopPropagation();
    }

    function close(swallow) {
      if (!active) return;
      active = false;
      window.removeEventListener('pointermove', onMove, true);
      window.removeEventListener('pointerdown', onPickClick, true);
      window.removeEventListener('contextmenu', onCtx, true);
      window.removeEventListener('wheel', onWheel, { capture: true });
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('mousedown', blockMouse, true);
      window.removeEventListener('mouseup', blockMouse, true);
      window.removeEventListener('click', blockEvents, true);
      window.removeEventListener('dblclick', blockEvents, true);
      window.removeEventListener('auxclick', blockEvents, true);
      document.body.classList.remove('eyedrop-active');
      if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      if (!swallow) return;
      // 取色这一下产生的后续鼠标 / 点击事件不要落到界面控件上
      window.addEventListener('mousedown', blockMouse, true);
      window.addEventListener('mouseup', blockMouse, true);
      window.addEventListener('click', blockEvents, true);
      window.addEventListener('dblclick', blockEvents, true);
      window.addEventListener('auxclick', blockEvents, true);
      clearTimeout(swallowTimer);
      swallowTimer = setTimeout(function () {
        window.removeEventListener('mousedown', blockMouse, true);
        window.removeEventListener('mouseup', blockMouse, true);
        window.removeEventListener('click', blockEvents, true);
        window.removeEventListener('dblclick', blockEvents, true);
        window.removeEventListener('auxclick', blockEvents, true);
      }, 180);
    }

    function blockEvents(e) {
      e.preventDefault();
      e.stopPropagation();
    }

    window.addEventListener('pointermove', onMove, true);
    window.addEventListener('pointerdown', onPickClick, true);
    window.addEventListener('contextmenu', onCtx, true);
    window.addEventListener('wheel', onWheel, { capture: true, passive: false });
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('mousedown', blockMouse, true);
    window.addEventListener('mouseup', blockMouse, true);
  }

  function colorRow(opt) {
    var row = h('div', 'frow');
    row.appendChild(h('label', 'flabel', opt.label));
    var box = h('div', 'inline');
    var color = makeColorField(opt.hex, {
      onLive: function (hex) {
        setColorField(color, hex);
        M.beginEdit();
        opt.onColor(hex);
        schedulePaint();
      },
      onCommit: function () { commit(); }
    });
    var alpha = document.createElement('input');
    alpha.type = 'range';
    alpha.className = 'range';
    alpha.min = 0;
    alpha.max = 100;
    alpha.step = 1;
    alpha.value = Math.round((opt.a === undefined ? 1 : opt.a) * 100);
    var out = h('span', 'fvalue', alpha.value + '%');

    alpha.addEventListener('input', function () {
      M.beginEdit();
      opt.onAlpha(parseInt(alpha.value, 10) / 100);
      out.textContent = alpha.value + '%';
      schedulePaint();
    });
    alpha.addEventListener('change', function () { commit(); });

    box.appendChild(color);
    box.appendChild(alpha);
    box.appendChild(out);
    row.appendChild(box);

    syncers.push(function () {
      if (opt.get) {
        var v = opt.get();
        setColorField(color, v.hex);
        if (document.activeElement !== alpha) {
          alpha.value = Math.round(v.a * 100);
          out.textContent = alpha.value + '%';
        }
      }
    });
    return row;
  }

  function selectRow(label, options, value, onChange, tip) {
    var row = h('div', 'frow');
    row.appendChild(h('label', 'flabel', label));
    var sel = document.createElement('select');
    options.forEach(function (o) {
      var op = document.createElement('option');
      op.value = o[0];
      op.textContent = o[1];
      sel.appendChild(op);
    });
    sel.value = value;
    sel.addEventListener('change', function () {
      M.beginEdit();
      onChange(sel.value);
      M.endEdit();
      refreshLayers();
      R.paint();
      autosave();
    });
    var box = h('div', 'inline');
    if (tip) sel.style.maxWidth = '168px';
    box.appendChild(sel);
    if (tip) box.appendChild(tipDot(tip));
    row.appendChild(box);
    return row;
  }

  /* 说明收进 ? 里，悬停才显示 */
  function tipDot(text) {
    var b = h('button', 'qdot', '?');
    b.type = 'button';
    b.title = text;
    return b;
  }

  _.colorRow = colorRow;
  _.hsvToHex = hsvToHex;
  _.makeColorField = makeColorField;
  _.parseHex6 = parseHex6;
  _.rgbToHsv = rgbToHsv;
  _.selectRow = selectRow;
  _.setColorField = setColorField;
})();
