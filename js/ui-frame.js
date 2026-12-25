/* ===== SNH Backdrop Studio · 交互与界面 · 自定义装饰边框 ===== */
(function () {
  'use strict';

  var SNH = window.SNH;
  var M = SNH.model;
  var R = SNH.render;
  var _ = (SNH._ui = SNH._ui || {});
  var autosave = _.autosave;
  var clamp = _.clamp;
  var h = _.h;
  var refreshProps = _.refreshProps;
  var refreshThumbs = _.refreshThumbs;
  var schedulePaint = _.schedulePaint;

  /* ---------- 自定义素材边框弹窗 ---------- */
  var CF_ROLE_DEFS = [
    { id: 'tl', label: '左上角', kind: 'corner' },
    { id: 'tr', label: '右上角', kind: 'corner' },
    { id: 'bl', label: '左下角', kind: 'corner' },
    { id: 'br', label: '右下角', kind: 'corner' },
    { id: 'top', label: '上边纹', kind: 'edge-h' },
    { id: 'bottom', label: '下边纹', kind: 'edge-h' },
    { id: 'left', label: '左边纹', kind: 'edge-v' },
    { id: 'right', label: '右边纹', kind: 'edge-v' },
    { id: 'centerTop', label: '顶部中饰', kind: 'center' },
    { id: 'centerBottom', label: '底部中饰', kind: 'center' }
  ];

  var CF_BG3_EXAMPLE = {
    host: 'div.box-frame',
    lines: { enabled: true, top: true, bottom: true, left: true, right: true, thickness: 2, length: 1980, offset: 0, color: '' },
    roles: {
      tl: { url: 'https://baldursgate3.game/faq/corner-small-left-top.svg', width: 94, height: 94, flipX: false, flipY: false },
      tr: { url: 'https://baldursgate3.game/faq/corner-small-right-top.svg', width: 94, height: 94, flipX: false, flipY: false },
      bl: { url: 'https://baldursgate3.game/faq/corner-small-left-bottom.svg', width: 94, height: 94, flipX: false, flipY: false },
      br: { url: 'https://baldursgate3.game/faq/corner-small-right-bottom.svg', width: 94, height: 94, flipX: false, flipY: false },
      bottom: { url: 'https://baldursgate3.game/svg/modal-pattern.svg', height: 11, flipX: false, flipY: true, bgRepeat: 'repeat' },
      left: { url: 'https://baldursgate3.game/svg/modal-pattern-vertical.svg', width: 11, flipX: true, flipY: false, bgRepeat: 'repeat' },
      right: { url: 'https://baldursgate3.game/svg/modal-pattern-vertical.svg', width: 11, flipX: false, flipY: false, bgRepeat: 'repeat' },
      top: { url: 'https://baldursgate3.game/svg/modal-pattern.svg', height: 11, flipX: false, flipY: false, bgRepeat: 'repeat' }
    }
  };

  var cfState = { layer: null, slots: {}, previewBg: 'dark' };

  function customRoleCount(L) {
    var c = L && L.custom && L.custom.roles;
    if (!c) return 0;
    var n = 0;
    Object.keys(c).forEach(function (id) {
      var r = c[id];
      if (r && r.imgId && M.imgOf(r.imgId)) n++;
    });
    return n;
  }

  function customRoleSummary(L) {
    var n = customRoleCount(L);
    return n ? ('已设置 ' + n + ' 个素材') : '尚未设置素材，点击左侧按钮导入 SVG / 图片链接或上传';
  }

  function cfRoleObj(L, roleId) {
    var c = M.ensureDecoCustom(L);
    var ro = c.roles[roleId];
    if (!ro || typeof ro !== 'object') ro = c.roles[roleId] = M.emptyDecoCustomRole();
    else if (ro.repeat === undefined) ro.repeat = true;
    return ro;
  }

  function cfNormalizeUrl(raw) {
    var s = (raw || '').trim();
    if (!s) throw new Error('链接为空');
    if (/^data:/i.test(s)) return s;
    if (s.indexOf('//') === 0) s = 'https:' + s;
    if (!/^https?:\/\//i.test(s)) throw new Error('请输入 http(s) 链接或 data URL');
    return s;
  }

  function cfFileName(target) {
    try {
      var u = new URL(target);
      var n = decodeURIComponent((u.pathname.split('/').pop() || ''));
      return n || '边框素材';
    } catch (e) {
      return '边框素材';
    }
  }

  function cfShortUrl(u) {
    return u.length > 96 ? u.slice(0, 94) + '…' : u;
  }

  function cfLog(msg, cls) {
    var box = document.getElementById('cfLog');
    if (!box) return;
    var span = document.createElement('span');
    if (cls) span.className = cls;
    span.textContent = msg + '\n';
    box.appendChild(span);
    box.scrollTop = box.scrollHeight;
  }
  function cfClearLog() {
    var box = document.getElementById('cfLog');
    if (box) box.innerHTML = '';
  }

  function cfFetchWithTimeout(url, timeout) {
    var ctrl = new AbortController();
    var timer = setTimeout(function () { ctrl.abort(); }, timeout);
    return fetch(url, { cache: 'no-store', signal: ctrl.signal }).then(function (resp) {
      clearTimeout(timer);
      if (!resp.ok) throw new Error('HTTP ' + resp.status);
      return resp;
    }, function (err) {
      clearTimeout(timer);
      throw err;
    });
  }

  function cfBlobToDataUrl(blob, target) {
    return new Promise(function (resolve, reject) {
      var clean = (target || '').split('?')[0].split('#')[0].toLowerCase();
      var mime = 'image/png';
      if (/\.svg$/.test(clean)) mime = 'image/svg+xml';
      else if (/\.jpe?g$/.test(clean)) mime = 'image/jpeg';
      else if (/\.webp$/.test(clean)) mime = 'image/webp';
      else if (/\.gif$/.test(clean)) mime = 'image/gif';
      else if (blob.type && blob.type.indexOf('image/') === 0) mime = blob.type;
      var useBlob = blob;
      if (mime === 'image/svg+xml' && blob.type !== mime) useBlob = new Blob([blob], { type: mime });
      var fr = new FileReader();
      fr.onload = function () { resolve(fr.result); };
      fr.onerror = function () { reject(new Error('读取图片失败')); };
      fr.readAsDataURL(useBlob);
    });
  }

  function cfFetchAsDataUrl(target) {
    if (/^data:/i.test(target)) return Promise.resolve(target);
    var attempts = [];
    // 先尝试直链读取；直链缺少跨域响应头时再自动改用公共 CORS 代理
    if (/^https?:\/\//i.test(target)) attempts.push(target);
    attempts.push('https://proxy.cors.dev/' + target);
    attempts.push('https://api.allorigins.win/raw?url=' + encodeURIComponent(target));
    var idx = 0;
    function next() {
      if (idx >= attempts.length) return Promise.reject(new Error('链接加载失败（代理不可用或资源无法访问）'));
      var u = attempts[idx++];
      return cfFetchWithTimeout(u, 30000)
        .then(function (resp) { return resp.blob(); })
        .then(function (blob) { return cfBlobToDataUrl(blob, target); })
        .catch(function (err) {
          if (idx < attempts.length) return next();
          throw err;
        });
    }
    return next();
  }

  function cfUpdateSlotLoading(roleId, on) {
    var ref = cfState.slots[roleId];
    if (!ref) return;
    ref.thumb.classList.toggle('loading', !!on);
    ref.loadBtn.disabled = !!on;
    ref.loadBtn.textContent = on ? '加载中' : '加载';
  }

  function cfSyncSlot(roleId) {
    var L = cfState.layer;
    var ref = cfState.slots[roleId];
    if (!L || !ref) return;
    var c = M.ensureDecoCustom(L);
    var r = c.roles[roleId];
    var rec = r && r.imgId ? M.imgOf(r.imgId) : null;
    ref.cbx.checked = !!(r && r.flipX);
    ref.cby.checked = !!(r && r.flipY);
    if (ref.cbr) ref.cbr.checked = !r || r.repeat !== false;
    if (rec && rec.src) {
      ref.img.src = rec.src;
      ref.thumb.classList.add('has-img');
      ref.card.classList.add('has-img');
      ref.note.className = 'cf-note ok';
      ref.note.textContent = (rec.w || '?') + '×' + (rec.h || '?') + ' · ' + (r.name || rec.name || '已加载');
      if (!ref.urlInput.value && r && r.sourceUrl) ref.urlInput.value = r.sourceUrl;
      ref.errorMsg = '';
    } else {
      ref.img.removeAttribute('src');
      ref.thumb.classList.remove('has-img');
      ref.card.classList.remove('has-img');
      if (ref.errorMsg) {
        ref.note.className = 'cf-note err';
        ref.note.textContent = ref.errorMsg;
      } else {
        ref.note.className = 'cf-note';
        ref.note.textContent = '未设置';
      }
    }
  }

  function cfUpdatePreview() {
    var cv = document.getElementById('cfPreview');
    if (!cv || !cfState.layer || !R.drawDecoCustomPreview) return;
    var doc = M.doc ? M.doc() : null;
    R.drawDecoCustomPreview(cv, cfState.layer, doc ? doc.w : 1368, doc ? doc.h : 318, cfState.previewBg);
  }

  function cfHexColor(v) {
    var s = String(v || '').trim();
    if (/^#[0-9a-f]{6}$/i.test(s)) return s.toLowerCase();
    if (/^#[0-9a-f]{3}$/i.test(s)) {
      return ('#' + s.charAt(1) + s.charAt(1) + s.charAt(2) + s.charAt(2) + s.charAt(3) + s.charAt(3)).toLowerCase();
    }
    return '';
  }

  function cfSyncLinesPanel() {
    var L = cfState.layer;
    if (!L) return;
    var en = document.getElementById('cfLinesEnable');
    if (!en) return;
    var c = M.ensureDecoCustom(L);
    var ln = c.lines;
    en.checked = ln.enabled === true;
    document.getElementById('cfLineTop').checked = ln.top !== false;
    document.getElementById('cfLineBottom').checked = ln.bottom !== false;
    document.getElementById('cfLineLeft').checked = ln.left !== false;
    document.getElementById('cfLineRight').checked = ln.right !== false;
    function setPair(rid, nid, val, min, max) {
      var r = document.getElementById(rid);
      var n = document.getElementById(nid);
      if (!r || !n) return;
      var v = Math.max(min, Math.min(max, Math.round(val)));
      r.value = v;
      n.value = v;
    }
    setPair('cfLineThicknessR', 'cfLineThickness', ln.thickness, 1, 40);
    setPair('cfLineLengthR', 'cfLineLength', ln.length, 20, 4000);
    setPair('cfLineOffsetR', 'cfLineOffset', ln.offset, 0, 120);
    var autoCb = document.getElementById('cfLineAutoColor');
    var colorInput = document.getElementById('cfLineColor');
    var swatch = document.getElementById('cfLineSwatch');
    var sample = (R.decoCustomCornerColor ? R.decoCustomCornerColor(c.roles) : '') || '#d8b36a';
    var isAuto = !ln.color;
    if (autoCb) autoCb.checked = isAuto;
    if (colorInput) {
      colorInput.disabled = isAuto;
      colorInput.value = cfHexColor(isAuto ? sample : ln.color) || sample;
    }
    if (swatch) swatch.style.background = cfHexColor(isAuto ? sample : ln.color) || sample;
  }

  function cfSetLinesField(key, val) {
    var L = cfState.layer;
    if (!L) return;
    M.beginEdit();
    M.ensureDecoCustom(L).lines[key] = val;
    M.endEdit();
    cfUpdatePreview();
    schedulePaint();
    autosave();
  }

  function cfAfterRoleChanged() {
    if (_.decoCustomSummaryUpdater) _.decoCustomSummaryUpdater();
    cfSyncLinesPanel();
    refreshThumbs();
    cfUpdatePreview();
    schedulePaint();
    autosave();
  }

  function cfAssignRec(L, roleId, rec, name, sourceUrl, quietLog) {
    if (cfState.layer !== L) return null;
    M.beginEdit();
    var ro = cfRoleObj(L, roleId);
    ro.imgId = rec.id;
    ro.name = name || rec.name || '边框素材';
    ro.sourceUrl = sourceUrl || '';
    M.endEdit();
    var ref = cfState.slots[roleId];
    if (ref) {
      ref.errorMsg = '';
      cfUpdateSlotLoading(roleId, false);
    }
    cfSyncSlot(roleId);
    cfAfterRoleChanged();
    if (!quietLog) cfLog(roleId + ' 加载成功：' + ro.name, 'ok');
    return rec;
  }

  function cfLoadRoleData(L, roleId, dataUrl, name, sourceUrl) {
    return M.addImageFromSrc(dataUrl, name || '边框素材').then(function (rec) {
      return cfAssignRec(L, roleId, rec, name || rec.name || '边框素材', sourceUrl, false);
    });
  }

  function cfLoadUrl(roleId, raw, opts) {
    if (!cfState.layer) return Promise.resolve(null);
    var L = cfState.layer;
    var target;
    try {
      target = cfNormalizeUrl(raw);
    } catch (e) {
      var ref0 = cfState.slots[roleId];
      if (ref0) { ref0.errorMsg = e.message; cfSyncSlot(roleId); }
      cfLog(roleId + '：' + e.message, 'err');
      return Promise.resolve(null);
    }
    var ref = cfState.slots[roleId];
    if (ref) {
      ref.urlInput.value = target;
      ref.errorMsg = '';
    }
    cfUpdateSlotLoading(roleId, true);
    if (!opts || !opts.silentLog) cfLog('正在加载 ' + roleId + '：' + cfShortUrl(target));
    return cfFetchAsDataUrl(target)
      .then(function (dataUrl) {
        return cfLoadRoleData(L, roleId, dataUrl, cfFileName(target), target.indexOf('data:') === 0 ? '' : target);
      })
      .catch(function (e) {
        if (cfState.layer !== L) return null;
        var msg = e && e.message ? e.message : '加载失败';
        var ref2 = cfState.slots[roleId];
        if (ref2) ref2.errorMsg = msg;
        cfUpdateSlotLoading(roleId, false);
        cfSyncSlot(roleId);
        cfLog(roleId + ' 加载失败：' + msg, 'err');
        return null;
      });
  }

  function cfLoadFile(roleId, file) {
    if (!cfState.layer || !file) return;
    var L = cfState.layer;
    var ref = cfState.slots[roleId];
    if (ref) ref.errorMsg = '';
    cfUpdateSlotLoading(roleId, true);
    cfLog('正在读取本地文件：' + file.name);
    M.addImageFromFile(file).then(function (rec) {
      return cfAssignRec(L, roleId, rec, file.name, '', false);
    }).catch(function (e) {
      if (cfState.layer !== L) return;
      var msg = e && e.message ? e.message : '文件读取失败';
      var ref2 = cfState.slots[roleId];
      if (ref2) ref2.errorMsg = msg;
      cfUpdateSlotLoading(roleId, false);
      cfSyncSlot(roleId);
      cfLog(roleId + ' 读取失败：' + msg, 'err');
    });
  }

  function cfSetRoleField(roleId, key, val) {
    var L = cfState.layer;
    if (!L) return;
    M.beginEdit();
    var ro = cfRoleObj(L, roleId);
    ro[key] = val;
    M.endEdit();
    cfUpdatePreview();
    schedulePaint();
    autosave();
  }

  function cfClearRole(roleId) {
    var L = cfState.layer;
    if (!L) return;
    M.beginEdit();
    var c = M.ensureDecoCustom(L);
    delete c.roles[roleId];
    M.endEdit();
    var ref = cfState.slots[roleId];
    if (ref) {
      ref.urlInput.value = '';
      ref.errorMsg = '';
      cfUpdateSlotLoading(roleId, false);
    }
    cfSyncSlot(roleId);
    cfAfterRoleChanged();
    cfLog(roleId + ' 已清除');
  }

  function cfBuildJsonConfig(L) {
    var c = M.ensureDecoCustom(L);
    var ln = c.lines;
    var out = {
      version: 1,
      canvas: {
        cornerSize: Math.round(c.cornerSize),
        edgeThickness: Math.round(c.edgeThickness),
        centerSize: Math.round(c.centerSize),
        inset: L.inset === undefined ? 12 : Math.round(Number(L.inset) || 0),
        lines: {
          enabled: ln.enabled === true,
          top: ln.top !== false,
          bottom: ln.bottom !== false,
          left: ln.left !== false,
          right: ln.right !== false,
          thickness: Math.round(ln.thickness),
          length: Math.round(ln.length),
          offset: Math.round(ln.offset),
          color: ln.color || ''
        }
      },
      roles: {}
    };
    CF_ROLE_DEFS.forEach(function (def) {
      var r = c.roles[def.id];
      if (!r || !r.imgId) return;
      var rec = M.imgOf(r.imgId);
      if (!rec || !rec.src) return;
      var item = { flipX: !!r.flipX, flipY: !!r.flipY };
      if (def.kind === 'edge-h' || def.kind === 'edge-v') item.repeat = r.repeat !== false;
      if (r.sourceUrl) item.url = r.sourceUrl;
      item.name = r.name || rec.name || '';
      item.dataUrl = rec.src;
      out.roles[def.id] = item;
    });
    return out;
  }

  function cfApplyJsonText(text) {
    var L = cfState.layer;
    if (!L) return;
    var obj;
    try {
      obj = JSON.parse(text);
    } catch (e) {
      cfLog('JSON 解析失败：' + (e && e.message ? e.message : e), 'err');
      return;
    }
    var rolesObj = obj.roles || obj;
    if (!rolesObj || typeof rolesObj !== 'object') {
      cfLog('JSON 中没有 roles 配置', 'err');
      return;
    }
    var c = M.ensureDecoCustom(L);
    var pending = [];

    M.beginEdit();
    if (obj.canvas) {
      c.cornerSize = clamp(Math.round(Number(obj.canvas.cornerSize) || 72), 16, 220);
      c.edgeThickness = clamp(Math.round(Number(obj.canvas.edgeThickness) || 12), 2, 60);
      c.centerSize = clamp(Math.round(Number(obj.canvas.centerSize) || 36), 10, 160);
      if (typeof obj.canvas.inset === 'number') L.inset = clamp(Math.round(obj.canvas.inset), 0, 120);
    } else {
      var tl = rolesObj.tl || rolesObj.tr || rolesObj.bl || rolesObj.br;
      var tcs = tl ? (Number(tl.width) || Number(tl.height) || 0) : 0;
      if (tcs) c.cornerSize = clamp(Math.round(tcs), 16, 220);
      var te = rolesObj.top || rolesObj.bottom;
      var tes = te ? (Number(te.height) || 0) : 0;
      var le = rolesObj.left || rolesObj.right;
      var les = le ? (Number(le.width) || 0) : 0;
      if (tes) c.edgeThickness = clamp(Math.round(tes), 2, 60);
      else if (les) c.edgeThickness = clamp(Math.round(les), 2, 60);
    }
    // 四边中线配置既可放在 canvas.lines，也可放在顶层 lines（如「载入例子」）
    var srcLines = (obj.canvas && obj.canvas.lines) || obj.lines;
    if (srcLines && typeof srcLines === 'object') {
      var ln = c.lines;
      ln.enabled = srcLines.enabled === true;
      if (typeof srcLines.top === 'boolean') ln.top = srcLines.top;
      if (typeof srcLines.bottom === 'boolean') ln.bottom = srcLines.bottom;
      if (typeof srcLines.left === 'boolean') ln.left = srcLines.left;
      if (typeof srcLines.right === 'boolean') ln.right = srcLines.right;
      ln.thickness = clamp(Math.round(Number(srcLines.thickness) || 2), 1, 40);
      ln.length = clamp(Math.round(Number(srcLines.length) || 200), 20, 4000);
      ln.offset = clamp(Math.round(Number(srcLines.offset) || 0), 0, 120);
      ln.color = cfHexColor(srcLines.color);
    }
    c.roles = {};
    CF_ROLE_DEFS.forEach(function (def) {
      var src = rolesObj[def.id];
      if (!src) return;
      var ro = M.emptyDecoCustomRole();
      ro.flipX = !!src.flipX;
      ro.flipY = !!src.flipY;
      if (def.kind === 'edge-h' || def.kind === 'edge-v') {
        ro.repeat = src.repeat === undefined ? (src.bgRepeat === 'no-repeat' ? false : true) : !!src.repeat;
      }
      ro.name = src.name || '';
      ro.sourceUrl = src.url || '';
      c.roles[def.id] = ro;
      if (src.dataUrl) {
        pending.push({ id: def.id, ro: ro, dataUrl: src.dataUrl, url: src.url || '', name: src.name || '' });
      } else if (src.url) {
        pending.push({ id: def.id, ro: ro, dataUrl: '', url: src.url, name: src.name || '' });
      }
    });
    M.endEdit();

    CF_ROLE_DEFS.forEach(function (def) {
      var ref = cfState.slots[def.id];
      if (!ref) return;
      ref.errorMsg = '';
      ref.urlInput.value = (c.roles[def.id] && c.roles[def.id].sourceUrl) || '';
      cfSyncSlot(def.id);
    });
    if (_.decoCustomSummaryUpdater) _.decoCustomSummaryUpdater();
    cfSyncLinesPanel();
    refreshThumbs();
    cfUpdatePreview();
    schedulePaint();
    autosave();

    if (!pending.length) {
      cfLog('已应用配置（没有可加载的图片链接）', 'warn');
      return;
    }
    cfLog('正在加载配置中的 ' + pending.length + ' 个素材…');
    var jobs = pending.map(function (item) {
      if (item.dataUrl) {
        cfUpdateSlotLoading(item.id, true);
        return M.addImageFromSrc(item.dataUrl, item.name || '边框素材')
          .then(function (rec) { return cfAssignRec(L, item.id, rec, item.name || '边框素材', item.url || '', true); })
          .catch(function (e) {
            if (cfState.layer !== L) return;
            var ref = cfState.slots[item.id];
            if (ref) ref.errorMsg = e && e.message ? e.message : '加载失败';
            cfUpdateSlotLoading(item.id, false);
            cfSyncSlot(item.id);
            cfLog(item.id + ' 加载失败：' + (e && e.message ? e.message : e), 'err');
          });
      }
      return cfLoadUrl(item.id, item.url, { silentLog: true });
    });
    Promise.all(jobs).then(function () {
      if (cfState.layer !== L) return;
      CF_ROLE_DEFS.forEach(function (def) { cfSyncSlot(def.id); });
      cfAfterRoleChanged();
      var ok = 0, fail = 0;
      CF_ROLE_DEFS.forEach(function (def) {
        var r = M.ensureDecoCustom(L).roles[def.id];
        if (r && r.imgId && M.imgOf(r.imgId)) ok++;
        else if (r && r.sourceUrl) fail++;
      });
      cfLog('素材加载完成：成功 ' + ok + ' 个' + (fail ? '，失败 ' + fail + ' 个' : ''), fail ? 'warn' : 'ok');
    });
  }

  function cfBuildSlot(def, L) {
    var card = h('div', 'cf-slot');
    card.dataset.role = def.id;
    var head = h('div', 'cf-slot-head');
    head.appendChild(h('span', 'cf-slot-title', def.label));
    head.appendChild(h('span', 'cf-slot-code', def.id));
    var clearBtn = h('button', 'mini cf-clear', '清除');
    clearBtn.type = 'button';
    clearBtn.addEventListener('click', function () { cfClearRole(def.id); });
    head.appendChild(clearBtn);
    card.appendChild(head);

    var body = h('div', 'cf-slot-body');
    var thumb = h('div', 'cf-thumb');
    thumb.title = '点击上传图片，或把图片拖到这里';
    var img = document.createElement('img');
    img.alt = def.label;
    var ph = h('span', 'cf-ph', '点击 / 拖入 SVG 或图片');
    var loading = h('span', 'cf-loading', '加载中…');
    thumb.appendChild(img);
    thumb.appendChild(ph);
    thumb.appendChild(loading);
    body.appendChild(thumb);

    var fields = h('div', 'cf-fields');
    var urlRow = h('div', 'cf-url-row');
    var urlInput = document.createElement('input');
    urlInput.type = 'text';
    urlInput.placeholder = 'SVG / 图片链接';
    var loadBtn = h('button', 'mini primary', '加载');
    loadBtn.type = 'button';
    urlRow.appendChild(urlInput);
    urlRow.appendChild(loadBtn);
    fields.appendChild(urlRow);

    var fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'image/*,.svg,.svgz';
    fileInput.hidden = true;
    fields.appendChild(fileInput);

    var checks = h('div', 'cf-checks');
    var flipXLab = h('label');
    var cbx = document.createElement('input');
    cbx.type = 'checkbox';
    flipXLab.appendChild(cbx);
    flipXLab.appendChild(document.createTextNode('水平翻转'));
    var flipYLab = h('label');
    var cby = document.createElement('input');
    cby.type = 'checkbox';
    flipYLab.appendChild(cby);
    flipYLab.appendChild(document.createTextNode('垂直翻转'));
    checks.appendChild(flipXLab);
    checks.appendChild(flipYLab);

    var cbr = null;
    if (def.kind === 'edge-h' || def.kind === 'edge-v') {
      var repLab = h('label');
      cbr = document.createElement('input');
      cbr.type = 'checkbox';
      cbr.checked = true;
      repLab.appendChild(cbr);
      repLab.appendChild(document.createTextNode('平铺'));
      checks.appendChild(repLab);
    }
    var uploadLab = h('label', 'btn mini cf-upload', '上传');
    uploadLab.appendChild(fileInput);
    checks.appendChild(uploadLab);
    fields.appendChild(checks);

    var note = h('div', 'cf-note', '未设置');
    fields.appendChild(note);
    body.appendChild(fields);
    card.appendChild(body);

    var ref = {
      def: def, card: card, thumb: thumb, img: img, ph: ph, loading: loading,
      urlInput: urlInput, loadBtn: loadBtn, fileInput: fileInput,
      cbx: cbx, cby: cby, cbr: cbr, note: note, errorMsg: ''
    };
    cfState.slots[def.id] = ref;

    loadBtn.addEventListener('click', function () { cfLoadUrl(def.id, urlInput.value); });
    urlInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        cfLoadUrl(def.id, urlInput.value);
      }
    });
    thumb.addEventListener('click', function () { fileInput.click(); });
    fileInput.addEventListener('change', function () {
      var f = fileInput.files && fileInput.files[0];
      fileInput.value = '';
      if (f) cfLoadFile(def.id, f);
    });
    card.addEventListener('dragover', function (e) {
      if (e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') >= 0) {
        e.preventDefault();
        card.classList.add('dragover');
      }
    });
    card.addEventListener('dragleave', function () { card.classList.remove('dragover'); });
    card.addEventListener('drop', function (e) {
      card.classList.remove('dragover');
      var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) {
        e.preventDefault();
        cfLoadFile(def.id, f);
      }
    });
    cbx.addEventListener('change', function () { cfSetRoleField(def.id, 'flipX', cbx.checked); });
    cby.addEventListener('change', function () { cfSetRoleField(def.id, 'flipY', cby.checked); });
    if (cbr) cbr.addEventListener('change', function () { cfSetRoleField(def.id, 'repeat', cbr.checked); });
    return card;
  }

  function openCustomFrameModal(L) {
    if (!L || L.type !== 'deco') return;
    M.ensureDecoCustom(L);
    cfState.layer = L;
    cfState.slots = {};
    document.getElementById('cfCornerSlots').innerHTML = '';
    document.getElementById('cfEdgeSlots').innerHTML = '';
    document.getElementById('cfCenterSlots').innerHTML = '';
    CF_ROLE_DEFS.forEach(function (def) {
      var card = cfBuildSlot(def, L);
      if (def.kind === 'corner') document.getElementById('cfCornerSlots').appendChild(card);
      else if (def.kind === 'edge-h' || def.kind === 'edge-v') document.getElementById('cfEdgeSlots').appendChild(card);
      else document.getElementById('cfCenterSlots').appendChild(card);
    });
    CF_ROLE_DEFS.forEach(function (def) { cfSyncSlot(def.id); });
    var bgSel = document.getElementById('cfPreviewBg');
    if (bgSel) bgSel.value = cfState.previewBg || 'dark';
    cfSyncLinesPanel();
    cfClearLog();
    cfLog('为四角 / 四边指定 SVG 或图片；支持链接加载、本地上传或拖拽图片文件到卡片。', '');
    document.getElementById('customFrameModal').hidden = false;
    cfUpdatePreview();
  }

  function closeCustomFrameModal() {
    var mask = document.getElementById('customFrameModal');
    if (mask) mask.hidden = true;
    cfState.layer = null;
    cfState.slots = {};
    refreshProps();
    schedulePaint();
  }

  function cfBindLinesControls() {
    var en = document.getElementById('cfLinesEnable');
    if (!en) return;
    en.addEventListener('change', function () { cfSetLinesField('enabled', en.checked); });
    [['cfLineTop', 'top'], ['cfLineBottom', 'bottom'], ['cfLineLeft', 'left'], ['cfLineRight', 'right']].forEach(function (pair) {
      var el = document.getElementById(pair[0]);
      if (el) el.addEventListener('change', function () { cfSetLinesField(pair[1], el.checked); });
    });
    function bindNum(rid, nid, key, min, max) {
      var r = document.getElementById(rid);
      var n = document.getElementById(nid);
      if (!r || !n) return;
      function apply(raw) {
        var v = Number(raw);
        if (!isFinite(v)) v = parseFloat(r.value) || min;
        v = Math.max(min, Math.min(max, Math.round(v)));
        r.value = v;
        n.value = v;
        cfSetLinesField(key, v);
      }
      r.addEventListener('input', function () { apply(r.value); });
      r.addEventListener('change', function () { apply(r.value); });
      n.addEventListener('change', function () { apply(n.value); });
      n.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { apply(n.value); n.blur(); }
      });
    }
    bindNum('cfLineThicknessR', 'cfLineThickness', 'thickness', 1, 40);
    bindNum('cfLineLengthR', 'cfLineLength', 'length', 20, 4000);
    bindNum('cfLineOffsetR', 'cfLineOffset', 'offset', 0, 120);
    var autoCb = document.getElementById('cfLineAutoColor');
    var colorInput = document.getElementById('cfLineColor');
    if (autoCb) autoCb.addEventListener('change', function () {
      var L = cfState.layer;
      if (!L) return;
      if (autoCb.checked) {
        cfSetLinesField('color', '');
      } else {
        var sample = R.decoCustomCornerColor ? R.decoCustomCornerColor(M.ensureDecoCustom(L).roles) : '';
        cfSetLinesField('color', cfHexColor(sample) || '#d8b36a');
      }
      cfSyncLinesPanel();
    });
    if (colorInput) colorInput.addEventListener('input', function () {
      if (colorInput.disabled) return;
      cfSetLinesField('color', colorInput.value);
      var swatch = document.getElementById('cfLineSwatch');
      if (swatch) swatch.style.background = colorInput.value;
    });
  }

  _.CF_BG3_EXAMPLE = CF_BG3_EXAMPLE;
  _.cfApplyJsonText = cfApplyJsonText;
  _.cfBindLinesControls = cfBindLinesControls;
  _.cfBuildJsonConfig = cfBuildJsonConfig;
  _.cfLog = cfLog;
  _.cfState = cfState;
  _.cfUpdatePreview = cfUpdatePreview;
  _.closeCustomFrameModal = closeCustomFrameModal;
  _.customRoleCount = customRoleCount;
  _.customRoleSummary = customRoleSummary;
  _.openCustomFrameModal = openCustomFrameModal;
})();
