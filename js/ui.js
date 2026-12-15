/* ===== SNH Backdrop Studio · 交互与界面 ===== */
(function () {
  'use strict';

  var SNH = window.SNH;
  var M = SNH.model;
  var R = SNH.render;

  var els = {};
  var drag = null;
  var layerDrag = null;
  var spaceHeld = false;
  var syncers = [];
  var autosaveTimer = 0;
  var rafId = 0;
  var LS_KEY = 'snh_backdrop_studio_v2';
  var wheelEditTimer = 0;
  var aspectLock = true;   // 缩放锁：开启时拖动缩放手柄与输入 W/H 都保持等比

  /* ---------- DOM 小工具 ---------- */
  function h(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  }

  function clamp(v, a, b) {
    return Math.max(a, Math.min(b, v));
  }

  function round(v, d) {
    var p = Math.pow(10, d || 0);
    return Math.round(v * p) / p;
  }

  function toast(msg, type) {
    els.toast.textContent = msg;
    els.toast.className = 'toast on' + (type === 'err' ? ' err' : '');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () {
      els.toast.className = 'toast' + (type === 'err' ? ' err' : '');
    }, 2200);
  }

  /* ---------- 编辑事务 ---------- */
  function commit() {
    M.endEdit();
    autosave();
  }

  function schedulePaint() {
    if (rafId) return;
    rafId = requestAnimationFrame(function () {
      rafId = 0;
      R.paint();
      runSync();
    });
  }

  function runSync() {
    for (var i = 0; i < syncers.length; i++) {
      try { syncers[i](); } catch (e) { /* 忽略单项刷新异常 */ }
    }
  }

  /* ---------- 刷新界面 ---------- */
  function refreshAll() {
    refreshTabs();
    refreshSlots();
    refreshLayers();
    refreshProps();
    refreshDocFields();
    updateZoomLabel();
    R.paint();
  }

  function refreshTabs() {
    var btns = els.tabs.querySelectorAll('button');
    for (var i = 0; i < btns.length; i++) {
      btns[i].classList.toggle('on', btns[i].dataset.tpl === M.state.templateId);
    }
    var tpl = M.templateById(M.state.templateId);
    els.groupTag.textContent = tpl.note + ' · ' + tpl.short;
  }

  function refreshSlots() {
    var host = els.slotList;
    host.innerHTML = '';
    var doc = M.doc();
    doc.slots.forEach(function (slot) {
      var card = h('div', 'slot' + (slot.id === M.state.activeSlotId ? ' on' : ''));
      var cv = document.createElement('canvas');
      card.appendChild(cv);
      var meta = h('div', 'slot-meta');
      meta.appendChild(h('b', null, slot.label));
      meta.appendChild(h('span', null, slot.file + '.png'));
      card.appendChild(meta);

      var del = h('button', 'slot-del', '×');
      del.title = '删除这张图';
      del.addEventListener('click', function (e) {
        e.stopPropagation();
        removeSlot(slot.id);
      });
      card.appendChild(del);

      card.addEventListener('click', function () {
        selectSlot(slot.id);
      });
      card.addEventListener('dblclick', function () {
        renameSlot(slot);
      });
      host.appendChild(card);
      R.drawThumb(cv, slot, doc);
    });
  }

  function refreshThumbs() {
    var cards = els.slotList.children;
    var doc = M.doc();
    for (var i = 0; i < cards.length && i < doc.slots.length; i++) {
      var cv = cards[i].querySelector('canvas');
      if (cv) R.drawThumb(cv, doc.slots[i], doc);
    }
  }

  var KIND = { image: '图片', gradient: '渐变', solid: '纯色' };
  var KIND_TAG = { image: '图', gradient: '渐', solid: '色' };

  function refreshLayers() {
    var host = els.layerList;
    host.innerHTML = '';
    var slot = M.slot();
    if (!slot || !slot.layers.length) {
      host.appendChild(h('div', 'empty-tip', '本图还没有图层\n点上方「图片」导入，或直接把图片拖进画布'));
      return;
    }
    for (var i = slot.layers.length - 1; i >= 0; i--) {
      host.appendChild(layerRow(slot, slot.layers[i], i));
    }
  }

  function layerRow(slot, L, index) {
    var row = h('div', 'layer' + (L.id === M.state.activeLayerId ? ' on' : '') + (L.visible ? '' : ' hidden'));
    var tag = h('span', 'ltype' + (L.type === 'gradient' ? ' g' : L.type === 'solid' ? ' s' : ''), KIND_TAG[L.type]);
    row.appendChild(tag);
    row.appendChild(h('span', 'lname', L.name || KIND[L.type]));

    var eye = h('button', 'lbtn' + (L.visible ? '' : ' off'), L.visible ? '●' : '○');
    eye.title = '显示 / 隐藏';
    eye.addEventListener('click', function (e) {
      e.stopPropagation();
      M.beginEdit();
      L.visible = !L.visible;
      M.endEdit();
      refreshLayers();
      refreshThumbs();
      R.paint();
      autosave();
    });
    row.appendChild(eye);

    var del = h('button', 'lbtn', '×');
    del.title = '删除图层';
    del.addEventListener('click', function (e) {
      e.stopPropagation();
      deleteLayer(L.id);
    });
    row.appendChild(del);

    row.addEventListener('click', function () { selectLayer(L.id); });

    // 拖动排序
    row.draggable = true;
    row.addEventListener('dragstart', function (e) {
      layerDrag = { id: L.id };
      row.classList.add('dragging');
      try {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', L.id);
      } catch (err) { /* 合成事件可能不带 dataTransfer */ }
    });
    row.addEventListener('dragend', function () {
      row.classList.remove('dragging');
      clearDropMarks();
      layerDrag = null;
    });
    row.addEventListener('dragover', function (e) {
      if (!layerDrag) return;
      e.preventDefault();
      e.stopPropagation();
      try { e.dataTransfer.dropEffect = 'move'; } catch (err) { /* 忽略 */ }
      var r = row.getBoundingClientRect();
      var after = e.clientY - r.top > r.height / 2;
      clearDropMarks();
      row.classList.add(after ? 'drop-after' : 'drop-before');
    });
    row.addEventListener('dragleave', function () {
      row.classList.remove('drop-before', 'drop-after');
    });
    row.addEventListener('drop', function (e) {
      if (!layerDrag) return;
      e.preventDefault();
      e.stopPropagation();
      var after = row.classList.contains('drop-after');
      reorderLayer(layerDrag.id, L.id, after);
      clearDropMarks();
      layerDrag = null;
    });

    return row;
  }

  function clearDropMarks() {
    var rows = els.layerList.querySelectorAll('.layer');
    for (var i = 0; i < rows.length; i++) {
      rows[i].classList.remove('drop-before', 'drop-after');
    }
  }

  /* 拖动排序：以「列表显示顺序（上=顶层）」为准，移动后写回数组 */
  function reorderLayer(srcId, targetId, after) {
    var slot = M.slot();
    if (!slot || srcId === targetId) return;
    var display = slot.layers.slice().reverse();
    var from = -1;
    var to = -1;
    for (var i = 0; i < display.length; i++) {
      if (display[i].id === srcId) from = i;
      if (display[i].id === targetId) to = i;
    }
    if (from < 0 || to < 0 || from === to) return;
    M.beginEdit();
    var insert = after ? to + 1 : to;
    var moved = display.splice(from, 1)[0];
    if (from < insert) insert -= 1;
    display.splice(insert, 0, moved);
    slot.layers = display.reverse();
    M.endEdit();
    R.invalidate();
    refreshLayers();
    refreshThumbs();
    R.paint();
    autosave();
  }

  function refreshDocFields() {
    var doc = M.doc();
    els.docW.value = doc.w;
    els.docH.value = doc.h;
    els.docBg.value = doc.bg;
    els.docBgText.value = doc.bg;
    els.chkGuides.checked = !!M.state.view.guides;
    els.chkPreview.checked = !!M.state.view.preview;
    var ov = doc.overlay || {};
    els.chkOverlay.checked = !!ov.visible;
    els.overlayAlpha.value = Math.round((ov.alpha === undefined ? 0.45 : ov.alpha) * 100);
    els.chkOverlay.disabled = !ov.srcId;
  }

  function updateZoomLabel() {
    els.zoomLabel.textContent = Math.round(M.state.view.scale * 100) + '%';
  }

  /* ---------- 选择 ---------- */
  function selectSlot(id) {
    M.state.activeSlotId = id;
    M.state.activeLayerId = null;
    refreshSlots();
    refreshLayers();
    refreshProps();
    R.paint();
  }

  /* ---------- 组内图片增删改 ---------- */
  function groupPrefix() {
    var doc = M.doc();
    var first = doc.slots[0];
    var base = first ? String(first.file || '') : '';
    var prefix = base.indexOf('_') >= 0 ? base.split('_')[0] : base;
    return prefix || M.templateById(doc.tplId).label;
  }

  function addSlot() {
    var doc = M.doc();
    var used = {};
    doc.slots.forEach(function (s) { used[s.label] = 1; });
    var n = 1;
    while (used['新图片 ' + n]) n += 1;
    M.beginEdit();
    var slot = {
      id: M.uid('sl'),
      key: 'extra_' + n,
      label: '新图片 ' + n,
      file: groupPrefix() + '_新' + n,
      layers: []
    };
    doc.slots.push(slot);
    M.endEdit();
    M.state.activeSlotId = slot.id;
    M.state.activeLayerId = null;
    refreshAll();
    autosave();
    toast('已新增一张，双击名称可改名');
  }

  function removeSlot(id) {
    var doc = M.doc();
    if (doc.slots.length <= 1) {
      toast('至少要保留一张图', 'err');
      return;
    }
    var idx = -1;
    for (var i = 0; i < doc.slots.length; i++) {
      if (doc.slots[i].id === id) idx = i;
    }
    if (idx < 0) return;
    M.beginEdit();
    doc.slots.splice(idx, 1);
    M.endEdit();
    if (M.state.activeSlotId === id) {
      var next = doc.slots[Math.min(idx, doc.slots.length - 1)];
      M.state.activeSlotId = next.id;
      M.state.activeLayerId = null;
    }
    refreshAll();
    autosave();
    toast('已删除该图（可 Ctrl+Z 撤销）');
  }

  function renameSlot(slot) {
    var name = window.prompt('名称（同时用作导出文件名）', slot.label);
    if (name === null) return;
    name = name.trim();
    if (!name) return;
    M.beginEdit();
    slot.label = name;
    slot.file = groupPrefix() + '_' + name.replace(/[\\/:*?"<>|]/g, '_');
    M.endEdit();
    refreshAll();
    autosave();
  }

  function selectLayer(id) {
    M.state.activeLayerId = id;
    refreshLayers();
    refreshProps();
    R.paint();
  }

  function deleteLayer(id) {
    var slot = M.slot();
    if (!slot) return;
    M.beginEdit();
    for (var i = 0; i < slot.layers.length; i++) {
      if (slot.layers[i].id === id) {
        slot.layers.splice(i, 1);
        break;
      }
    }
    if (M.state.activeLayerId === id) M.state.activeLayerId = null;
    M.endEdit();
    refreshLayers();
    refreshProps();
    refreshThumbs();
    R.paint();
    autosave();
  }

  /* ---------- 属性面板控件 ---------- */
  function block(title, kindText) {
    var root = h('section', 'pblock');
    var head = h('header', 'phead');
    var h3 = h('h3', null, title);
    head.appendChild(h3);
    if (kindText) head.appendChild(h('span', 'kind', kindText));
    root.appendChild(head);
    var body = h('div', 'pbody');
    root.appendChild(body);
    return { root: root, body: body, title: h3 };
  }

  function hint(text) {
    return h('div', 'hint', text);
  }

  function labelRow(label, nodes) {
    var row = h('div', 'frow');
    row.appendChild(h('label', 'flabel', label));
    var box = h('div', 'inline');
    (Array.isArray(nodes) ? nodes : [nodes]).forEach(function (n) { box.appendChild(n); });
    row.appendChild(box);
    return row;
  }

  function btnRow(items) {
    var row = h('div', 'btn-row');
    items.forEach(function (it) {
      var b = h('button', 'mini' + (it.on ? ' on' : ''), it.label);
      if (it.title) b.title = it.title;
      b.addEventListener('click', function () {
        M.beginEdit();
        it.run();
        M.endEdit();
        refreshLayers();
        refreshThumbs();
        refreshProps();
        R.paint();
        autosave();
      });
      row.appendChild(b);
    });
    return row;
  }

  function sliderRow(opt) {
    var row = h('div', 'frow');
    row.appendChild(h('label', 'flabel', opt.label));
    var wrap = h('div', 'fslider');
    var input = document.createElement('input');
    input.type = 'range';
    input.className = 'range';
    input.min = opt.min;
    input.max = opt.max;
    input.step = opt.step === undefined ? 1 : opt.step;
    input.value = opt.value;
    var out = h('span', 'fvalue', opt.format ? opt.format(parseFloat(opt.value)) : String(opt.value));
    input.addEventListener('input', function () {
      var v = parseFloat(input.value);
      M.beginEdit();
      opt.onInput(v);
      out.textContent = opt.format ? opt.format(v) : String(v);
      schedulePaint();
    });
    input.addEventListener('change', function () {
      commit();
      if (opt.onDone) opt.onDone();
    });
    wrap.appendChild(input);
    wrap.appendChild(out);
    row.appendChild(wrap);
    syncers.push(function () {
      if (document.activeElement === input) return;
      if (opt.get) input.value = opt.get();
      out.textContent = opt.format ? opt.format(parseFloat(input.value)) : input.value;
    });
    return row;
  }

  function colorRow(opt) {
    var row = h('div', 'frow');
    row.appendChild(h('label', 'flabel', opt.label));
    var box = h('div', 'inline');
    var color = document.createElement('input');
    color.type = 'color';
    color.value = opt.hex;
    var alpha = document.createElement('input');
    alpha.type = 'range';
    alpha.className = 'range';
    alpha.min = 0;
    alpha.max = 100;
    alpha.step = 1;
    alpha.value = Math.round((opt.a === undefined ? 1 : opt.a) * 100);
    var out = h('span', 'fvalue', alpha.value + '%');

    color.addEventListener('input', function () {
      M.beginEdit();
      opt.onColor(color.value);
      schedulePaint();
    });
    color.addEventListener('change', function () { commit(); });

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
        if (document.activeElement !== color) color.value = v.hex;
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

  function checkRow(label, checked, onChange) {
    var row = h('div', 'frow');
    row.appendChild(h('label', 'flabel', label));
    var box = h('div', 'inline');
    var wrap = h('label', 'check');
    var cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = checked;
    cb.addEventListener('change', function () {
      M.beginEdit();
      onChange(cb.checked);
      M.endEdit();
      R.paint();
      autosave();
    });
    wrap.appendChild(cb);
    wrap.appendChild(h('span', null, '启用'));
    box.appendChild(wrap);
    row.appendChild(box);
    return row;
  }

  /* ---------- 属性面板 ---------- */
  function refreshProps() {
    var host = els.props;
    host.innerHTML = '';
    syncers.length = 0;

    var doc = M.doc();
    var L = M.layer();

    if (!L) {
      var b0 = block('画布', null);
      b0.body.appendChild(hint('在画布中点击图片即可选中；按下 G 切到渐变工具后，在画布上拖拽可直接拉出渐变。\n滚轮缩放视图，中键拖拽平移。'));
      b0.body.appendChild(labelRow('尺寸', [
        makeDocNum('w'), h('span', 'dim', '×'), makeDocNum('h')
      ]));
      b0.body.appendChild(labelRow('底色', makeBgColor()));
      b0.body.appendChild(hint((M.GUIDES[doc.tplId] || {}).note || ''));
      host.appendChild(b0.root);
      return;
    }

    var b = block(L.name || KIND[L.type], KIND[L.type]);

    var nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.className = 'text';
    nameInput.value = L.name || '';
    var nameDirty = false;
    nameInput.addEventListener('input', function () {
      if (!nameDirty) {
        M.beginEdit();
        nameDirty = true;
      }
      L.name = nameInput.value;
      b.title.textContent = nameInput.value || KIND[L.type];
    });
    nameInput.addEventListener('change', function () {
      nameDirty = false;
      commit();
      refreshLayers();
    });
    b.body.appendChild(labelRow('名称', nameInput));

    b.body.appendChild(selectRow('混合模式', M.BLENDS, L.blend, function (v) { L.blend = v; }));

    b.body.appendChild(sliderRow({
      label: '不透明度',
      min: 0, max: 100, step: 1,
      value: Math.round(L.opacity * 100),
      format: function (v) { return Math.round(v) + '%'; },
      get: function () { return Math.round(L.opacity * 100); },
      onInput: function (v) { L.opacity = v / 100; }
    }));

    b.body.appendChild(checkRow('显示', L.visible, function (v) {
      L.visible = v;
      refreshLayers();
      refreshThumbs();
    }));

    host.appendChild(b.root);

    if (L.type === 'image') buildImageProps(host, L, doc);
    else if (L.type === 'gradient') buildGradientProps(host, L, doc);
    else buildSolidProps(host, L);
  }

  function makeDocNum(which) {
    var doc = M.doc();
    var input = document.createElement('input');
    input.type = 'number';
    input.className = 'num';
    input.min = 16;
    input.max = 4096;
    input.value = doc[which];
    input.addEventListener('change', function () {
      var v = parseInt(input.value, 10);
      if (isNaN(v)) return;
      setDocSize(which === 'w' ? v : doc.w, which === 'h' ? v : doc.h);
    });
    return input;
  }

  function makeBgColor() {
    var doc = M.doc();
    var input = document.createElement('input');
    input.type = 'color';
    input.value = doc.bg;
    input.addEventListener('input', function () {
      doc.bg = input.value;
      els.docBg.value = input.value;
      els.docBgText.value = input.value;
      R.invalidate();
      R.paint();
    });
    input.addEventListener('change', autosave);
    return input;
  }

  function setDocSize(w, h) {
    var doc = M.doc();
    w = clamp(Math.round(w), 16, 4096);
    h = clamp(Math.round(h), 16, 4096);
    if (w === doc.w && h === doc.h) return;
    M.beginEdit();
    doc.w = w;
    doc.h = h;
    M.endEdit();
    R.invalidate();
    refreshAll();
    autosave();
  }

  /* ---------- 图片属性 ---------- */
  function buildImageProps(host, L, doc) {
    var rec = M.imgOf(L.srcId);
    if (!rec) {
      var miss = block('图片');
      miss.body.appendChild(hint('这张图片的数据已丢失，请重新导入。'));
      host.appendChild(miss.root);
      return;
    }

    var b = block('图片');

    b.body.appendChild(btnRow([
      {
        label: '适应', title: '完整放入画布（可能留白）', run: function () {
          var k = Math.min(doc.w / rec.w, doc.h / rec.h);
          L.sx = k; L.sy = k;
          L.x = doc.w / 2; L.y = doc.h / 2;
        }
      },
      {
        label: '填充', title: '铺满画布（可能裁切）', run: function () {
          var k = Math.max(doc.w / rec.w, doc.h / rec.h);
          L.sx = k; L.sy = k;
          L.x = doc.w / 2; L.y = doc.h / 2;
        }
      },
      { label: '原始', title: '按图片原始像素显示', run: function () { L.sx = 1; L.sy = 1; } },
      { label: '居中', title: '位置回到画布中心', run: function () { L.x = doc.w / 2; L.y = doc.h / 2; } }
    ]));

    b.body.appendChild(labelRow('位置', [
      numberFieldSmall(L, 'x', 'X'),
      numberFieldSmall(L, 'y', 'Y')
    ]));

    b.body.appendChild(scaleRow(L, rec));

    b.body.appendChild(sliderRow({
      label: '旋转',
      min: -180, max: 180, step: 1,
      value: round(L.rot || 0, 0),
      format: function (v) { return Math.round(v) + '°'; },
      get: function () { return round(L.rot || 0, 0); },
      onInput: function (v) { L.rot = v; }
    }));

    b.body.appendChild(btnRow([
      { label: L.flipX ? '水平翻转 ✓' : '水平翻转', run: function () { L.flipX = !L.flipX; } },
      { label: L.flipY ? '垂直翻转 ✓' : '垂直翻转', run: function () { L.flipY = !L.flipY; } },
      { label: '角度归零', run: function () { L.rot = 0; } }
    ]));

    b.body.appendChild(selectRow('边缘淡出', M.FADE_EDGES, L.fade.edge, function (v) {
      L.fade.edge = v;
    }, '边缘淡出：让图片一侧逐渐透明，用来把两张图「无缝」接在一起，比纯色遮罩更自然。'));

    b.body.appendChild(sliderRow({
      label: '淡出范围',
      min: 0, max: 100, step: 1,
      value: L.fade.size,
      format: function (v) { return Math.round(v) + '%'; },
      get: function () { return L.fade.size; },
      onInput: function (v) { L.fade.size = v; }
    }));

    host.appendChild(b.root);

    var be = block('扩图', '铺满');
    var opRow = h('div', 'btn-row');
    var opBtn = h('button', 'mini', '扩图铺满');
    opBtn.title = '图片没铺满画布时，用边缘内容延展补齐空白';
    opBtn.addEventListener('click', openOutpaint);
    opRow.appendChild(opBtn);
    be.body.appendChild(opRow);
    be.body.appendChild(hint('图片只盖住一部分画布时，把它未覆盖的区域按边缘内容延展补齐，不用另找大图。'));
    host.appendChild(be.root);

    var bf = block('调整');
    bf.body.appendChild(sliderRow({
      label: '模糊', min: 0, max: 40, step: 1, value: L.blur,
      format: function (v) { return Math.round(v) + 'px'; },
      get: function () { return L.blur; },
      onInput: function (v) { L.blur = v; }
    }));
    bf.body.appendChild(sliderRow({
      label: '亮度', min: 0, max: 200, step: 1, value: L.bright,
      format: function (v) { return Math.round(v) + '%'; },
      get: function () { return L.bright; },
      onInput: function (v) { L.bright = v; }
    }));
    bf.body.appendChild(sliderRow({
      label: '对比度', min: 0, max: 200, step: 1, value: L.contrast,
      format: function (v) { return Math.round(v) + '%'; },
      get: function () { return L.contrast; },
      onInput: function (v) { L.contrast = v; }
    }));
    bf.body.appendChild(sliderRow({
      label: '饱和度', min: 0, max: 200, step: 1, value: L.saturate,
      format: function (v) { return Math.round(v) + '%'; },
      get: function () { return L.saturate; },
      onInput: function (v) { L.saturate = v; }
    }));
    bf.body.appendChild(btnRow([{
      label: '重置调整', run: function () {
        L.blur = 0; L.bright = 100; L.contrast = 100; L.saturate = 100;
      }
    }]));
    bf.body.appendChild(hint('原图 ' + rec.w + ' × ' + rec.h + ' 像素。'));
    host.appendChild(bf.root);
  }

  function numberFieldSmall(L, key, tagText, factor, step) {
    var unit = factor || 1;
    var wrap = h('div', 'inline');
    wrap.style.flex = '1 1 0';
    var input = document.createElement('input');
    input.type = 'number';
    input.className = 'num';
    input.step = step || 1;
    input.style.width = '100%';
    input.value = round(L[key] * (unit === 100 ? 100 : 1), 1);
    var tag = h('span', 'dim mono', tagText);
    input.addEventListener('input', function () {
      var v = parseFloat(input.value);
      if (isNaN(v)) return;
      M.beginEdit();
      if (unit === 100) L[key] = v / 100;
      else L[key] = v;
      schedulePaint();
    });
    input.addEventListener('change', function () { commit(); });
    syncers.push(function () {
      if (document.activeElement === input) return;
      input.value = round(L[key] * (unit === 100 ? 100 : 1), 1);
    });
    wrap.appendChild(tag);
    wrap.appendChild(input);
    return wrap;
  }

  /* 缩放：W / H 百分比 + 锁定宽高比 */
  function scaleRow(L, rec) {
    var row = h('div', 'frow');
    row.appendChild(h('label', 'flabel', '缩放'));

    var wInput = null;
    var hInput = null;

    function makeBox(tagText, key) {
      var wrap = h('div', 'inline');
      wrap.style.flex = '1 1 0';
      var tag = h('span', 'dim mono', tagText);
      var input = document.createElement('input');
      input.type = 'number';
      input.className = 'num';
      input.step = 1;
      input.style.width = '100%';
      input.value = round(L[key] * 100, 1);
      input.addEventListener('input', function () {
        var v = parseFloat(input.value);
        if (isNaN(v) || v <= 0) return;
        var old = L[key];
        M.beginEdit();
        L[key] = v / 100;
        if (aspectLock && old > 0) {
          var other = key === 'sx' ? 'sy' : 'sx';
          L[other] = L[other] * (L[key] / old);
          var otherInput = key === 'sx' ? hInput : wInput;
          if (otherInput && document.activeElement !== otherInput) {
            otherInput.value = round(L[other] * 100, 1);
          }
        }
        schedulePaint();
      });
      input.addEventListener('change', function () { commit(); });
      wrap.appendChild(tag);
      wrap.appendChild(input);
      return { wrap: wrap, input: input };
    }

    var wBox = makeBox('W', 'sx');
    var hBox = makeBox('H', 'sy');
    wInput = wBox.input;
    hInput = hBox.input;

    var lockBtn = h('button', 'mini' + (aspectLock ? ' on' : ''), aspectLock ? '锁定' : '自由');
    lockBtn.title = aspectLock
      ? '已锁定宽高比：拖动缩放手柄保持等比（按住 Shift 临时自由），改 W/H 会同步另一边'
      : '未锁定：拖动缩放手柄可分别改变宽高（按住 Shift 临时等比），W/H 各自独立';
    lockBtn.addEventListener('click', function () {
      aspectLock = !aspectLock;
      lockBtn.textContent = aspectLock ? '锁定' : '自由';
      lockBtn.classList.toggle('on', aspectLock);
      lockBtn.title = aspectLock
        ? '已锁定宽高比：拖动缩放手柄保持等比（按住 Shift 临时自由），改 W/H 会同步另一边'
        : '未锁定：拖动缩放手柄可分别改变宽高（按住 Shift 临时等比），W/H 各自独立';
      refreshProps();
    });

    var box = h('div', 'inline');
    box.appendChild(wBox.wrap);
    box.appendChild(hBox.wrap);
    box.appendChild(lockBtn);
    row.appendChild(box);

    syncers.push(function () {
      if (document.activeElement !== wInput) wInput.value = round(L.sx * 100, 1);
      if (document.activeElement !== hInput) hInput.value = round(L.sy * 100, 1);
    });
    return row;
  }

  /* ---------- 渐变属性 ---------- */
  function buildGradientProps(host, L, doc) {
    var b = block('渐变');
    b.body.appendChild(btnRow([
      { label: '线性', on: L.mode === 'linear', run: function () { L.mode = 'linear'; } },
      { label: '径向', on: L.mode === 'radial', run: function () { L.mode = 'radial'; } }
    ]));

    b.body.appendChild(colorRow({
      label: '颜色 A',
      hex: L.c1.hex,
      a: L.c1.a,
      onColor: function (v) { L.c1.hex = v; },
      onAlpha: function (v) { L.c1.a = v; },
      get: function () { return L.c1; }
    }));

    b.body.appendChild(colorRow({
      label: '颜色 B',
      hex: L.c2.hex,
      a: L.c2.a,
      onColor: function (v) { L.c2.hex = v; },
      onAlpha: function (v) { L.c2.a = v; },
      get: function () { return L.c2; }
    }));

    b.body.appendChild(sliderRow({
      label: '中点',
      min: 5, max: 95, step: 1,
      value: Math.round((L.mid === undefined ? 0.5 : L.mid) * 100),
      format: function (v) { return Math.round(v) + '%'; },
      get: function () { return Math.round((L.mid === undefined ? 0.5 : L.mid) * 100); },
      onInput: function (v) { L.mid = v / 100; }
    }));

    b.body.appendChild(btnRow([
      { label: '反转', run: function () { var t = L.c1; L.c1 = L.c2; L.c2 = t; } },
      { label: '→', title: '从左到右', run: function () { L.x1 = 0; L.y1 = 0; L.x2 = doc.w; L.y2 = 0; } },
      { label: '←', title: '从右到左', run: function () { L.x1 = doc.w; L.y1 = 0; L.x2 = 0; L.y2 = 0; } },
      { label: '↓', title: '从上到下', run: function () { L.x1 = 0; L.y1 = 0; L.x2 = 0; L.y2 = doc.h; } },
      { label: '↗', title: '对角（左下→右上）', run: function () { L.x1 = 0; L.y1 = doc.h; L.x2 = doc.w; L.y2 = 0; } }
    ]));

    b.body.appendChild(hint('画布上拖动两个圆点即可调整渐变方向与长度；在渐变工具（G）下直接拖拽可新建渐变。'));
    host.appendChild(b.root);

    var bp = block('快速预设');
    var sw = h('div', 'btn-row');
    M.GRADIENT_PRESETS.forEach(function (p) {
      var btn = h('button', 'mini', p.name);
      btn.addEventListener('click', function () {
        M.beginEdit();
        var cfg = p.apply(doc);
        for (var k in cfg) {
          if (Object.prototype.hasOwnProperty.call(cfg, k)) L[k] = cfg[k];
        }
        M.endEdit();
        refreshProps();
        refreshThumbs();
        R.paint();
        autosave();
      });
      sw.appendChild(btn);
    });
    bp.body.appendChild(sw);

    var tintRow = h('div', 'swatches');
    M.TINTS.forEach(function (t) {
      var s = h('div', 'swatch');
      s.style.background = t.hex;
      s.title = t.name + ' 色调';
      s.addEventListener('click', function () {
        M.beginEdit();
        L.mode = 'linear';
        L.x1 = 0; L.y1 = 0; L.x2 = doc.w; L.y2 = 0;
        L.c1 = { hex: t.hex, a: 0.5 };
        L.c2 = { hex: t.hex, a: 0 };
        L.blend = 'overlay';
        L.opacity = 0.9;
        M.endEdit();
        refreshProps();
        refreshThumbs();
        R.paint();
        autosave();
      });
      tintRow.appendChild(s);
    });
    bp.body.appendChild(labelRow('稀有度色调', tintRow));
    bp.body.appendChild(hint('点色块会生成一道同色系叠加光，让四种稀有度的同一张底图呈现不同气质。'));
    host.appendChild(bp.root);
  }

  function buildSolidProps(host, L) {
    var b = block('纯色');
    b.body.appendChild(colorRow({
      label: '颜色',
      hex: L.hex,
      a: L.a,
      onColor: function (v) { L.hex = v; },
      onAlpha: function (v) { L.a = v; },
      get: function () { return { hex: L.hex, a: L.a }; }
    }));
    b.body.appendChild(hint('纯色层配合「正片叠底 / 滤色」可以整体压暗或提亮画面。'));
    host.appendChild(b.root);
  }

  /* ---------- 视图缩放 ---------- */
  function fitView() {
    var doc = M.doc();
    var stage = els.stage;
    var availW = Math.max(120, stage.clientWidth - 110);
    var availH = Math.max(90, stage.clientHeight - 150);
    var s = clamp(Math.min(availW / doc.w, availH / doc.h, 1), 0.05, 8);
    var v = M.state.view;
    v.scale = s;
    v.x = Math.round((stage.clientWidth - doc.w * s) / 2);
    v.y = Math.round((stage.clientHeight - doc.h * s) / 2 - 12);
    v.fit = true;
    R.paint();
    updateZoomLabel();
  }

  function stageCenter() {
    var r = els.stage.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }

  function zoomAt(newScale, clientX, clientY) {
    var v = M.state.view;
    var old = v.scale;
    var ns = clamp(newScale, 0.05, 8);
    if (Math.abs(ns - old) < 1e-4) return;
    var r = els.view.getBoundingClientRect();
    var cx = clientX === undefined || clientX === null ? r.left + r.width / 2 : clientX;
    var cy = clientY === undefined || clientY === null ? r.top + r.height / 2 : clientY;
    var dx = (cx - r.left - v.x) / old;
    var dy = (cy - r.top - v.y) / old;
    v.scale = ns;
    v.x = cx - r.left - dx * ns;
    v.y = cy - r.top - dy * ns;
    v.fit = false;
    R.paint();
    updateZoomLabel();
  }

  /* ---------- 画布坐标 ---------- */
  function toDoc(e) {
    var r = els.view.getBoundingClientRect();
    var v = M.state.view;
    return {
      x: (e.clientX - r.left - v.x) / v.scale,
      y: (e.clientY - r.top - v.y) / v.scale
    };
  }

  var DIR = {
    nw: { x: -1, y: -1 }, n: { x: 0, y: -1 }, ne: { x: 1, y: -1 }, e: { x: 1, y: 0 },
    se: { x: 1, y: 1 }, s: { x: 0, y: 1 }, sw: { x: -1, y: 1 }, w: { x: -1, y: 0 }
  };

  /* ---------- 指针交互 ---------- */
  function capture(el, id) {
    try { el.setPointerCapture(id); } catch (e) { /* 个别环境下无活动指针，忽略 */ }
  }

  function onPointerDown(e) {
    if (e.button === 1 || (e.button === 0 && spaceHeld)) {
      drag = {
        kind: 'pan',
        x: e.clientX, y: e.clientY,
        vx: M.state.view.x, vy: M.state.view.y
      };
      capture(els.view, e.pointerId);
      e.preventDefault();
      return;
    }
    if (e.button !== 0) return;

    var p = toDoc(e);
    var doc = M.doc();
    var slot = M.slot();
    var scale = M.state.view.scale;

    if (M.state.tool === 'gradient' && !e.altKey) {
      M.beginEdit();
      var g = M.makeGradientLayer(doc, {
        x1: p.x, y1: p.y, x2: p.x, y2: p.y,
        c1: { hex: '#000000', a: 1 },
        c2: { hex: '#000000', a: 0 }
      });
      g.name = M.nextLayerName(slot, '渐变');
      slot.layers.push(g);
      M.state.activeLayerId = g.id;
      drag = { kind: 'gradNew', L: g };
      capture(els.view, e.pointerId);
      refreshLayers();
      refreshProps();
      return;
    }

    var L = M.layer();
    if (L) {
      var hk = R.hitHandle(L, scale, p, 9);
      if (hk) {
        capture(els.view, e.pointerId);
        if (L.type === 'image') {
          if (hk === 'rot') startRotate(L, p);
          else startScale(L, hk, p);
        } else if (L.type === 'gradient') {
          M.beginEdit();
          drag = { kind: 'gradHandle', L: L, key: hk };
        }
        return;
      }
    }

    var hit = R.hitLayer(slot, p);
    if (hit) {
      if (hit.id !== M.state.activeLayerId) selectLayer(hit.id);
      M.beginEdit();
      drag = { kind: 'move', L: hit, p0: p, x0: hit.x, y0: hit.y };
      capture(els.view, e.pointerId);
      return;
    }

    if (M.state.activeLayerId) {
      M.state.activeLayerId = null;
      refreshLayers();
      refreshProps();
      R.paint();
    }
  }

  /* 吸附参考线集合：画布四边 / 中线 + 其他图片图层边缘 */
  function snapTargets(doc, exclude) {
    var vT = [0, doc.w / 2, doc.w];
    var hT = [0, doc.h / 2, doc.h];
    var slot = M.slot();
    if (slot) {
      for (var i = 0; i < slot.layers.length; i++) {
        var o = slot.layers[i];
        if (o === exclude || !o.visible || o.type !== 'image') continue;
        var b = R.layerBBox(o);
        if (!b) continue;
        vT.push(b.x, b.x + b.w / 2, b.x + b.w);
        hT.push(b.y, b.y + b.h / 2, b.y + b.h);
      }
    }
    return { v: vT, h: hT };
  }

  /* 贴边吸附：画布四边 / 画布中线 / 其他图片图层的边，阈值 7 屏幕像素 */
  function applySnap(L, doc, axis) {
    var bb = R.layerBBox(L);
    if (!bb) {
      M.state.snap = null;
      return;
    }
    var tol = 7 / (M.state.view.scale || 1);
    var hw = bb.w / 2;
    var hh = bb.h / 2;
    var tg = snapTargets(doc, L);
    var vT = tg.v;
    var hT = tg.h;

    var vHit = null;
    var hHit = null;
    var i2;
    var j;
    var d;

    if (axis !== 'y') {
      var cx = [L.x - hw, L.x, L.x + hw];
      for (i2 = 0; i2 < cx.length; i2++) {
        for (j = 0; j < vT.length; j++) {
          d = vT[j] - cx[i2];
          if (Math.abs(d) <= tol && (!vHit || Math.abs(d) < Math.abs(vHit.d))) vHit = { d: d, line: vT[j] };
        }
      }
      if (vHit) L.x += vHit.d;
    }

    if (axis !== 'x') {
      var cy = [L.y - hh, L.y, L.y + hh];
      for (i2 = 0; i2 < cy.length; i2++) {
        for (j = 0; j < hT.length; j++) {
          d = hT[j] - cy[i2];
          if (Math.abs(d) <= tol && (!hHit || Math.abs(d) < Math.abs(hHit.d))) hHit = { d: d, line: hT[j] };
        }
      }
      if (hHit) L.y += hHit.d;
    }

    M.state.snap = vHit || hHit
      ? { v: vHit ? [vHit.line] : [], h: hHit ? [hHit.line] : [] }
      : null;
  }

  function startScale(L, key, p) {
    var rec = M.imgOf(L.srcId);
    if (!rec) return;
    var d = DIR[key];
    var w0 = rec.w * L.sx;
    var h0 = rec.h * L.sy;
    var rad = ((L.rot || 0) * Math.PI) / 180;
    var ax = (-d.x * w0) / 2;
    var ay = (-d.y * h0) / 2;
    var anchor = {
      x: L.x + ax * Math.cos(rad) - ay * Math.sin(rad),
      y: L.y + ax * Math.sin(rad) + ay * Math.cos(rad)
    };
    M.beginEdit();
    drag = {
      kind: 'scale', L: L, dir: d, anchor: anchor,
      w0: w0, h0: h0, rot: rad, recW: rec.w, recH: rec.h
    };
  }

  function startRotate(L, p) {
    M.beginEdit();
    drag = {
      kind: 'rotate', L: L,
      center: { x: L.x, y: L.y },
      a0: Math.atan2(p.y - L.y, p.x - L.x),
      rot0: L.rot || 0
    };
  }

  /* 手柄朝向决定光标：跟随图层旋转角映射到 4 种缩放光标 */
  var HANDLE_DEG = { e: 0, se: 45, s: 90, sw: 135, w: 180, nw: 225, n: 270, ne: 315 };
  var DIR_CURSOR = ['ew-resize', 'nwse-resize', 'ns-resize', 'nesw-resize'];

  function updateViewCursor(e) {
    var view = els.view;
    if (spaceHeld) {
      view.style.cursor = '';
      return;
    }
    if (M.state.tool === 'gradient') {
      view.style.cursor = 'crosshair';
      return;
    }
    var p = toDoc(e);
    var L = M.layer();
    var slot = M.slot();
    if (L) {
      var hk = R.hitHandle(L, M.state.view.scale, p, 9);
      if (hk === 'rot') {
        view.style.cursor = 'grab';
        return;
      }
      if (hk && HANDLE_DEG[hk] !== undefined) {
        var a = (HANDLE_DEG[hk] + (L.rot || 0)) % 360;
        if (a < 0) a += 360;
        view.style.cursor = DIR_CURSOR[Math.round(a / 45) % 4];
        return;
      }
      if (hk) {
        view.style.cursor = 'move';
        return;
      }
    }
    var hit = slot ? R.hitLayer(slot, p) : null;
    view.style.cursor = hit ? 'move' : '';
  }

  function onPointerMove(e) {
    if (!drag) {
      updateViewCursor(e);
      return;
    }
    var p = toDoc(e);
    var L = drag.L;
    if (drag.kind !== 'move' && drag.kind !== 'scale') M.state.snap = null;

    if (drag.kind === 'pan') {
      M.state.view.x = drag.vx + (e.clientX - drag.x);
      M.state.view.y = drag.vy + (e.clientY - drag.y);
      M.state.view.fit = false;
      R.paint();
      return;
    }

    if (drag.kind === 'move') {
      var dx = p.x - drag.p0.x;
      var dy = p.y - drag.p0.y;
      var lockX = false;
      var lockY = false;
      if (e.shiftKey) {
        if (Math.abs(dx) > Math.abs(dy)) {
          dy = 0;
          lockY = true;
        } else {
          dx = 0;
          lockX = true;
        }
      }
      L.x = drag.x0 + dx;
      L.y = drag.y0 + dy;
      applySnap(L, M.doc(), lockY ? 'x' : lockX ? 'y' : 'both');
    } else if (drag.kind === 'scale') {
      var cos = Math.cos(drag.rot);
      var sin = Math.sin(drag.rot);
      var vx0 = p.x - drag.anchor.x;
      var vy0 = p.y - drag.anchor.y;
      var vx = vx0 * cos + vy0 * sin;
      var vy = -vx0 * sin + vy0 * cos;
      var newW = drag.dir.x !== 0 ? Math.max(8, Math.abs(vx)) : drag.w0;
      var newH = drag.dir.y !== 0 ? Math.max(8, Math.abs(vy)) : drag.h0;
      // 等比与否由属性面板的「锁定」决定，按住 Shift 临时取反（边中点与四角表现一致）
      var proportional = aspectLock ? !e.shiftKey : e.shiftKey;
      if (proportional) {
        if (drag.dir.x !== 0 && drag.dir.y !== 0) {
          var k = Math.max(newW / drag.w0, newH / drag.h0);
          newW = drag.w0 * k;
          newH = drag.h0 * k;
        } else if (drag.dir.x !== 0) {
          newH = drag.h0 * (newW / drag.w0);
        } else if (drag.dir.y !== 0) {
          newW = drag.w0 * (newH / drag.h0);
        }
      }
      L.sx = newW / drag.recW;
      L.sy = newH / drag.recH;
      var ox = (drag.dir.x * newW) / 2;
      var oy = (drag.dir.y * newH) / 2;
      L.x = drag.anchor.x + ox * cos - oy * sin;
      L.y = drag.anchor.y + ox * sin + oy * cos;

      // 缩放时的贴边吸附：让正在拖动的那条边对齐参考线（仅未旋转图层）
      M.state.snap = null;
      if (!drag.rot) {
        var docS = M.doc();
        var tgS = snapTargets(docS, L);
        var tolS = 7 / (M.state.view.scale || 1);
        var bestS = null;
        var m;
        var dd;
        if (drag.dir.x !== 0) {
          var edgeX = drag.anchor.x + drag.dir.x * newW;
          for (m = 0; m < tgS.v.length; m++) {
            dd = tgS.v[m] - edgeX;
            if (Math.abs(dd) <= tolS && (!bestS || Math.abs(dd) < Math.abs(bestS.d))) {
              bestS = { axis: 'x', line: tgS.v[m], d: dd };
            }
          }
        }
        if (drag.dir.y !== 0) {
          var edgeY = drag.anchor.y + drag.dir.y * newH;
          for (m = 0; m < tgS.h.length; m++) {
            dd = tgS.h[m] - edgeY;
            if (Math.abs(dd) <= tolS && (!bestS || Math.abs(dd) < Math.abs(bestS.d))) {
              bestS = { axis: 'y', line: tgS.h[m], d: dd };
            }
          }
        }
        if (bestS) {
          if (bestS.axis === 'x') {
            newW = Math.max(8, Math.abs(bestS.line - drag.anchor.x));
            if (proportional) newH = drag.h0 * (newW / drag.w0);
            M.state.snap = { v: [bestS.line], h: [] };
          } else {
            newH = Math.max(8, Math.abs(bestS.line - drag.anchor.y));
            if (proportional) newW = drag.w0 * (newH / drag.h0);
            M.state.snap = { v: [], h: [bestS.line] };
          }
          L.sx = newW / drag.recW;
          L.sy = newH / drag.recH;
          ox = (drag.dir.x * newW) / 2;
          oy = (drag.dir.y * newH) / 2;
          L.x = drag.anchor.x + ox * cos - oy * sin;
          L.y = drag.anchor.y + ox * sin + oy * cos;
        }
      }
    } else if (drag.kind === 'rotate') {
      var a = Math.atan2(p.y - drag.center.y, p.x - drag.center.x);
      var deg = drag.rot0 + ((a - drag.a0) * 180) / Math.PI;
      if (e.shiftKey) deg = Math.round(deg / 15) * 15;
      while (deg > 180) deg -= 360;
      while (deg < -180) deg += 360;
      L.rot = deg;
    } else if (drag.kind === 'gradNew' || drag.kind === 'gradHandle') {
      if (drag.key === 'g1') {
        L.x1 = p.x;
        L.y1 = p.y;
      } else if (drag.key === 'g2') {
        L.x2 = p.x;
        L.y2 = p.y;
      } else {
        L.x2 = p.x;
        L.y2 = p.y;
      }
      if (e.shiftKey) {
        if (Math.abs(L.x2 - L.x1) >= Math.abs(L.y2 - L.y1)) L.y2 = L.y1;
        else L.x2 = L.x1;
      }
    }
    schedulePaint();
  }

  function onPointerUp() {
    if (!drag) return;
    var kind = drag.kind;
    if (kind === 'gradNew') {
      var L = drag.L;
      if (Math.hypot(L.x2 - L.x1, L.y2 - L.y1) < 8) {
        var cfg = M.defaultGradientConfig(M.doc());
        L.x1 = cfg.x1;
        L.y1 = cfg.y1;
        L.x2 = cfg.x2;
        L.y2 = cfg.y2;
      }
    }
    drag = null;
    M.state.snap = null;
    if (kind !== 'pan') {
      commit();
      refreshLayers();
      refreshThumbs();
      refreshProps();
      R.paint();
    }
  }

  /* ---------- 导入 ---------- */
  function importFiles(files) {
    var list = [];
    for (var i = 0; i < files.length; i++) {
      if (/^image\//.test(files[i].type)) list.push(files[i]);
    }
    if (!list.length) {
      toast('没有可用的图片文件', 'err');
      return;
    }
    var doc = M.doc();
    var slots = doc.slots;
    var distribute = list.length > 1 && list.length === slots.length;
    M.beginEdit();
    var chain = Promise.resolve();
    var lastLayer = null;
    var lastSlotId = null;

    list.forEach(function (file, idx) {
      chain = chain.then(function () {
        return M.addImageFromFile(file);
      }).then(function (rec) {
        var target = distribute ? slots[idx] : M.slot();
        var layer = M.makeImageLayer(rec, doc);
        target.layers.push(layer);
        lastLayer = layer.id;
        lastSlotId = target.id;
      });
    });

    chain.then(function () {
      M.endEdit();
      R.invalidate();
      if (lastSlotId) M.state.activeSlotId = lastSlotId;
      M.state.activeLayerId = lastLayer;
      toast(distribute
        ? '已按组导入 ' + list.length + ' 张图片（每张图一张背景）'
        : '已导入 ' + list.length + ' 张图片');
      refreshAll();
      autosave();
    }).catch(function (err) {
      M.cancelEdit();
      toast(err && err.message ? err.message : '导入失败', 'err');
    });
  }

  /* ---------- 导出 ---------- */
  function safeName(name) {
    return String(name || 'backdrop').replace(/[\\/:*?"<>|]/g, '_').trim() || 'backdrop';
  }

  function downloadBlob(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(url);
      a.remove();
    }, 1500);
  }

  function exportOne(slot) {
    return new Promise(function (resolve) {
      var doc = M.doc();
      var cv = R.compose(slot, doc, true);
      cv.toBlob(function (blob) {
        downloadBlob(blob, safeName(slot.file || slot.label) + '.png');
        resolve();
      }, 'image/png');
    });
  }

  function exportAll() {
    var doc = M.doc();
    if (doc.slots.length === 1) {
      var only = doc.slots[0];
      exportOne(only).then(function () {
        toast('已导出 ' + (only.file || only.label) + '.png');
      });
      return;
    }
    var i = 0;
    function next() {
      if (i >= doc.slots.length) {
        toast('本组 ' + doc.slots.length + ' 张已导出（若浏览器提示多文件下载请选择允许）');
        return;
      }
      var slot = doc.slots[i];
      i += 1;
      exportOne(slot).then(function () {
        setTimeout(next, 260);
      });
    }
    next();
  }

  /* ---------- 工程 ---------- */
  function collectProject() {
    var images = {};
    Object.keys(M.state.images).forEach(function (id) {
      var rec = M.state.images[id];
      if (rec && rec.src) images[id] = { src: rec.src, name: rec.name };
    });
    return {
      app: 'SNH Backdrop Studio',
      version: 1,
      templateId: M.state.templateId,
      docs: M.state.docs,
      images: images
    };
  }

  function saveProject() {
    var stamp = new Date();
    var name = 'SNH_Backdrop_' +
      stamp.getFullYear() +
      ('0' + (stamp.getMonth() + 1)).slice(-2) +
      ('0' + stamp.getDate()).slice(-2) + '_' +
      ('0' + stamp.getHours()).slice(-2) +
      ('0' + stamp.getMinutes()).slice(-2) + '.json';
    var blob = new Blob([JSON.stringify(collectProject())], { type: 'application/json' });
    downloadBlob(blob, name);
    toast('工程已保存为 ' + name);
  }

  function applyProject(data, quiet) {
    M.state.images = {};
    var jobs = [];
    var images = data.images || {};
    Object.keys(images).forEach(function (id) {
      jobs.push(M.addImageFromSrc(images[id].src, images[id].name).then(function (rec) {
        M.state.images[id] = {
          id: id, el: rec.el, src: rec.src, w: rec.w, h: rec.h, name: rec.name
        };
        delete M.state.images[rec.id];
      }));
    });
    return Promise.all(jobs).then(function () {
      M.state.docs = data.docs || {};
      M.state.templateId = data.templateId || 'achievement';
      M.ensureDoc(M.state.templateId);
      M.state.activeSlotId = null;
      M.state.activeLayerId = null;
      M.repairSelection();
      M.resetHistory();
      R.invalidate();
      fitView();
      refreshAll();
      if (!quiet) toast('工程已载入');
    });
  }

  function openProject(file) {
    var fr = new FileReader();
    fr.onload = function () {
      try {
        var data = JSON.parse(fr.result);
        if (!data || !data.docs) throw new Error('文件结构不正确');
        applyProject(data).catch(function (e) {
          toast('载入失败：' + e.message, 'err');
        });
      } catch (err) {
        toast('打开失败：' + err.message, 'err');
      }
    };
    fr.onerror = function () {
      toast('无法读取文件', 'err');
    };
    fr.readAsText(file);
  }

  function autosave() {
    clearTimeout(autosaveTimer);
    autosaveTimer = setTimeout(function () {
      try {
        var data = collectProject();
        var images = data.images;
        var total = 0;
        Object.keys(images).forEach(function (id) { total += images[id].src.length; });
        if (total > 3.4e6) return;
        localStorage.setItem(LS_KEY, JSON.stringify(data));
      } catch (e) { /* 超配额时静默放弃自动暂存 */ }
    }, 1300);
  }

  /* ---------- 图层增删 ---------- */
  function addGradientLayer() {
    var doc = M.doc();
    var slot = M.slot();
    M.beginEdit();
    var cfg = M.defaultGradientConfig(doc);
    cfg.name = M.nextLayerName(slot, '渐变');
    var g = M.makeGradientLayer(doc, cfg);
    slot.layers.push(g);
    M.state.activeLayerId = g.id;
    M.endEdit();
    refreshLayers();
    refreshThumbs();
    refreshProps();
    R.paint();
    autosave();
  }

  function addSolidLayer() {
    var slot = M.slot();
    M.beginEdit();
    var s = M.makeSolidLayer({ hex: '#000000', a: 0.35 });
    s.name = M.nextLayerName(slot, '纯色');
    slot.layers.push(s);
    M.state.activeLayerId = s.id;
    M.endEdit();
    refreshLayers();
    refreshThumbs();
    refreshProps();
    R.paint();
    autosave();
  }

  function duplicateLayer() {
    var slot = M.slot();
    var L = M.layer();
    if (!slot || !L) return;
    M.beginEdit();
    var idx = slot.layers.indexOf(L);
    var copy = M.cloneLayer(L);
    copy.name = (L.name || KIND[L.type]) + ' 副本';
    slot.layers.splice(idx + 1, 0, copy);
    M.state.activeLayerId = copy.id;
    M.endEdit();
    refreshLayers();
    refreshThumbs();
    refreshProps();
    R.paint();
    autosave();
  }

  /* 图层复制 / 粘贴：剪贴板只存图层数据，可跨「组内图片」甚至跨模板互通 */
  var layerClip = null;

  function copyLayer() {
    var L = M.layer();
    if (!L) {
      toast('先选中一个图层再复制', 'err');
      return;
    }
    layerClip = JSON.parse(JSON.stringify(L));
    toast('已复制' + KIND[L.type] + '图层的全部数据');
  }

  function pasteLayer(ontoSameType) {
    if (!layerClip) {
      toast('剪贴板是空的，先用 Ctrl+C 复制图层', 'err');
      return;
    }
    var slot = M.slot();
    var doc = M.doc();
    if (!slot) return;
    var data = JSON.parse(JSON.stringify(layerClip));
    if (data.type === 'image' && !M.imgOf(data.srcId)) {
      toast('这张图片的数据已丢失，请重新导入', 'err');
      return;
    }
    fitToDoc(data, doc);

    // Ctrl+Shift+V：选中了同类图层时，直接把数据覆盖过去（不新增图层）
    var cur = M.layer();
    if (ontoSameType && cur && cur.type === data.type) {
      M.beginEdit();
      Object.keys(data).forEach(function (k) {
        if (k === 'id' || k === 'name' || k === 'visible') return;
        cur[k] = data[k];
      });
      M.endEdit();
      R.invalidate();
      refreshLayers();
      refreshThumbs();
      refreshProps();
      R.paint();
      autosave();
      toast('已把数据粘贴到「' + (cur.name || KIND[cur.type]) + '」');
      return;
    }

    // Ctrl+V（或没有同类图层可覆盖）→ 新建一个同样的图层
    data.id = M.uid('ly');
    M.beginEdit();
    slot.layers.push(data);
    M.state.activeLayerId = data.id;
    M.endEdit();
    R.invalidate();
    refreshLayers();
    refreshThumbs();
    refreshProps();
    R.paint();
    autosave();
    toast('已粘贴为「' + (slot.label || '当前图片') + '」中的新图层');
  }

  /* 跨模板时画布尺寸不同，避免粘完看不见 */
  function fitToDoc(L, doc) {
    if (L.type === 'gradient') {
      L.x1 = Math.max(0, Math.min(doc.w, L.x1));
      L.x2 = Math.max(0, Math.min(doc.w, L.x2));
      L.y1 = Math.max(0, Math.min(doc.h, L.y1));
      L.y2 = Math.max(0, Math.min(doc.h, L.y2));
      return;
    }
    if (L.type !== 'image') return;
    var bb = R.layerBBox(L);
    if (bb && (bb.x + bb.w < 0 || bb.x > doc.w || bb.y + bb.h < 0 || bb.y > doc.h)) {
      L.x = doc.w / 2;
      L.y = doc.h / 2;
    }
  }

  function syncGroup() {
    var doc = M.doc();
    var slot = M.slot();
    if (!slot) return;
    if (doc.slots.length < 2) {
      toast('本组只有一张，无需同步');
      return;
    }
    M.beginEdit();
    doc.slots.forEach(function (s) {
      if (s.id === slot.id) return;
      s.layers = slot.layers.map(function (l) {
        var c = JSON.parse(JSON.stringify(l));
        c.id = M.uid('ly');
        return c;
      });
    });
    M.endEdit();
    R.invalidate();
    refreshAll();
    autosave();
    toast('已同步到本组其他 ' + (doc.slots.length - 1) + ' 张（可 Ctrl+Z 撤销）');
  }

  function clearSlot() {
    var slot = M.slot();
    if (!slot || !slot.layers.length) {
      toast('当前这张还没有图层');
      return;
    }
    M.beginEdit();
    slot.layers = [];
    M.state.activeLayerId = null;
    M.endEdit();
    R.invalidate();
    refreshAll();
    autosave();
    toast('已清空当前图层（可 Ctrl+Z 撤销）');
  }

  /* ---------- 事件绑定 ---------- */
  function cacheDom() {
    els.tabs = document.getElementById('tabs');
    els.groupTag = document.getElementById('groupTag');
    els.slotList = document.getElementById('slotList');
    els.layerList = document.getElementById('layerList');
    els.props = document.getElementById('props');
    els.view = document.getElementById('view');
    els.stage = document.getElementById('stage');
    els.zoomLabel = document.getElementById('zoomLabel');
    els.docW = document.getElementById('docW');
    els.docH = document.getElementById('docH');
    els.docBg = document.getElementById('docBg');
    els.docBgText = document.getElementById('docBgText');
    els.chkGuides = document.getElementById('chkGuides');
    els.chkPreview = document.getElementById('chkPreview');
    els.chkOverlay = document.getElementById('chkOverlay');
    els.overlayAlpha = document.getElementById('overlayAlpha');
    els.toast = document.getElementById('toast');
    els.dropzone = document.getElementById('dropzone');
    els.fileImage = document.getElementById('fileImage');
    els.fileOverlay = document.getElementById('fileOverlay');
    els.fileProject = document.getElementById('fileProject');
  }

  function buildTabs() {
    M.TEMPLATES.forEach(function (tpl) {
      var b = document.createElement('button');
      b.dataset.tpl = tpl.id;
      b.appendChild(document.createTextNode(tpl.label));
      b.appendChild(h('small', null, tpl.note));
      b.addEventListener('click', function () { switchTemplate(tpl.id); });
      els.tabs.appendChild(b);
    });
  }

  function switchTemplate(id) {
    if (M.state.templateId === id) return;
    M.state.templateId = id;
    M.ensureDoc(id);
    M.state.activeSlotId = null;
    M.state.activeLayerId = null;
    M.repairSelection();
    R.invalidate();
    fitView();
    refreshAll();
  }

  /* 重置工程：清空当前内容与自动暂存，恢复到初始状态 */
  function resetProject() {
    var ok = window.confirm('重置工程会清空当前所有图片与图层，并清除自动暂存，恢复到初始状态。\n已另存的工程文件不受影响。确定继续？');
    if (!ok) return;
    clearTimeout(autosaveTimer);
    try { localStorage.removeItem(LS_KEY); } catch (e) { /* 忽略 */ }
    startFresh();
    toast('已重置到初始状态');
  }

  /* ---------- 关于 / 更新日志 ---------- */
  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text) node.textContent = text;
    return node;
  }

  /* ---------- 扩图铺满 ---------- */
  var opState = { mode: 'stretch', blur: 4, grain: 4, result: null, timer: 0 };
  var opUi = null;

  function openOutpaint() {
    var L = M.layer();
    if (!L || L.type !== 'image') {
      toast('请先选中一个图片图层');
      return;
    }
    var rec = M.imgOf(L.srcId);
    if (!rec) {
      toast('这张图片的数据已丢失，请重新导入');
      return;
    }
    var doc = M.doc();
    var bb = R.layerBBox(L);
    if (bb && bb.x <= 0.5 && bb.y <= 0.5 && bb.x + bb.w >= doc.w - 0.5 && bb.y + bb.h >= doc.h - 0.5) {
      toast('图片已经铺满画布，无需扩图');
      return;
    }
    buildOutpaintControls();
    document.getElementById('outpaintModal').hidden = false;
    refreshOutpaintPreview();
  }

  function closeOutpaint() {
    document.getElementById('outpaintModal').hidden = true;
    clearTimeout(opState.timer);
    opState.result = null;
  }

  function buildOutpaintControls() {
    var host = document.getElementById('opControls');
    if (host.dataset.ready) {
      syncOutpaintControls();
      return;
    }
    host.dataset.ready = '1';

    var modeRow = h('div', 'btn-row');
    var modes = [['stretch', '智能延展'], ['mirror', '镜像延展'], ['color', '取色渐变']];
    opUi = { modeBtns: [], sliders: {} };
    modes.forEach(function (m) {
      var btn = h('button', 'mini', m[1]);
      btn.addEventListener('click', function () {
        opState.mode = m[0];
        syncOutpaintControls();
        scheduleOutpaintPreview();
      });
      modeRow.appendChild(btn);
      opUi.modeBtns.push({ key: m[0], el: btn });
    });
    host.appendChild(modeRow);

    host.appendChild(opSlider('模糊', 0, 60, 'px', 'blur'));
    host.appendChild(opSlider('颗粒', 0, 20, '', 'grain'));
    host.appendChild(hint('智能延展：按行取图片边缘逐行拉伸，适合照片与实拍图。镜像延展：以图片边界镜像复制，适合绘画与对称构图。取色渐变：用边缘像素色向外做渐变，接缝完全对色，适合纯色、渐变、雾化的背景。模糊越大越柔和，颗粒用来消除大面积色带。'));
    syncOutpaintControls();
  }

  function opSlider(label, min, max, unit, key) {
    var row = h('div', 'frow');
    row.appendChild(h('label', 'flabel', label));
    var wrap = h('div', 'fslider');
    var input = document.createElement('input');
    input.type = 'range';
    input.className = 'range';
    input.min = min;
    input.max = max;
    input.step = 1;
    input.value = opState[key];
    var out = h('span', 'fvalue', input.value + unit);
    input.addEventListener('input', function () {
      opState[key] = parseInt(input.value, 10);
      out.textContent = input.value + unit;
      scheduleOutpaintPreview();
    });
    wrap.appendChild(input);
    wrap.appendChild(out);
    row.appendChild(wrap);
    opUi.sliders[key] = { input: input, out: out, unit: unit };
    return row;
  }

  function syncOutpaintControls() {
    if (!opUi) return;
    opUi.modeBtns.forEach(function (b) {
      b.el.classList.toggle('on', b.key === opState.mode);
    });
    for (var key in opUi.sliders) {
      if (!Object.prototype.hasOwnProperty.call(opUi.sliders, key)) continue;
      var s = opUi.sliders[key];
      if (document.activeElement !== s.input) s.input.value = opState[key];
      s.out.textContent = opState[key] + s.unit;
    }
  }

  function scheduleOutpaintPreview() {
    clearTimeout(opState.timer);
    opState.timer = setTimeout(refreshOutpaintPreview, 90);
  }

  function refreshOutpaintPreview() {
    var L = M.layer();
    var rec = L && L.type === 'image' ? M.imgOf(L.srcId) : null;
    if (!L || !rec) {
      closeOutpaint();
      return;
    }
    var doc = M.doc();
    var cv = R.outpaint(L, rec, doc, { mode: opState.mode, blur: opState.blur, grain: opState.grain });
    opState.result = cv;

    var view = document.getElementById('opCanvas');
    var maxW = 660;
    var k = Math.min(1, maxW / cv.width);
    view.width = Math.max(1, Math.round(cv.width * k));
    view.height = Math.max(1, Math.round(cv.height * k));
    var c = view.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, view.width, view.height);
    c.imageSmoothingQuality = 'high';
    c.drawImage(cv, 0, 0, view.width, view.height);
  }

  function applyOutpaint() {
    var L = M.layer();
    var rec = L && L.type === 'image' ? M.imgOf(L.srcId) : null;
    var cv = opState.result;
    if (!L || !rec || !cv) {
      closeOutpaint();
      return;
    }
    var doc = M.doc();
    var url = cv.toDataURL('image/png');
    M.addImageFromSrc(url, (rec.name || '图片') + ' · 扩图').then(function (nrec) {
      M.beginEdit();
      L.srcId = nrec.id;
      L.x = doc.w / 2;
      L.y = doc.h / 2;
      L.sx = 1;
      L.sy = 1;
      L.rot = 0;
      L.flipX = false;
      L.flipY = false;
      M.endEdit();
      closeOutpaint();
      refreshLayers();
      refreshThumbs();
      refreshProps();
      R.invalidate();
      R.paint();
      autosave();
      toast('已扩图铺满画布，可 Ctrl+Z 撤销');
    }, function () {
      toast('扩图结果生成失败', 'error');
    });
  }

  function renderAbout() {
    var host = document.getElementById('aboutBody');
    if (!host || host.dataset.ready) return;
    host.dataset.ready = '1';

    host.appendChild(el('p', 'about-intro',
      'Backdrop Studio 是 SteamNotifierHooray 的通知背景制作工具：导入图片，用拖动、缩放与渐变快速拼出成就 / 好友 / 启动通知的背景，导出后直接放进程序的 NotifyBackgrounds 目录。'));

    host.appendChild(el('div', 'about-meta', '作者：诗木'));

    var link = el('a', 'about-link', 'B 站主页 · SNH 使用教程与下载地址');
    link.href = M.BILIBILI;
    link.target = '_blank';
    link.rel = 'noopener';
    host.appendChild(link);

    host.appendChild(el('h4', null, '常用快捷键'));
    var keys = [
      ['空格 + 拖动', '平移画布'],
      ['滚轮', '缩放视图'],
      ['Ctrl+0 / Ctrl+1', '适应窗口 / 实际像素'],
      ['Ctrl+I', '导入图片'],
      ['Ctrl+E', '导出当前'],
      ['Ctrl+S', '保存工程'],
      ['Ctrl+Z / Ctrl+Y', '撤销 / 重做'],
      ['Ctrl+D', '复制出一个新图层'],
      ['Ctrl+C / Ctrl+V', '复制图层数据 / 粘贴为新图层'],
      ['Ctrl+Shift+V', '把复制的数据覆盖到选中的同类图层'],
      ['Delete', '删除图层'],
      ['方向键', '微调位置'],
      ['Shift + 拖角', '临时切换等比 / 自由缩放'],
      ['V / G', '移动工具 / 渐变工具'],
      ['Esc', '取消选择 / 关闭弹窗']
    ];
    var list = el('ul', 'keys');
    for (var k = 0; k < keys.length; k++) {
      var li = document.createElement('li');
      li.appendChild(el('kbd', null, keys[k][0]));
      li.appendChild(document.createTextNode(keys[k][1]));
      list.appendChild(li);
    }
    host.appendChild(list);

    host.appendChild(el('h4', null, '主要功能'));
    for (var i = 0; i < M.CHANGELOG.length; i++) {
      var log = M.CHANGELOG[i];
      var item = el('div', 'log-item');
      var head = el('div', 'log-head');
      head.appendChild(el('b', null, 'v' + log.v));
      head.appendChild(el('span', 'log-date', log.date));
      item.appendChild(head);
      var ul = document.createElement('ul');
      for (var j = 0; j < log.items.length; j++) {
        ul.appendChild(el('li', null, log.items[j]));
      }
      item.appendChild(ul);
      host.appendChild(item);
    }
  }

  function openAbout() {
    renderAbout();
    var modal = document.getElementById('aboutModal');
    var chip = document.getElementById('aboutVer');
    var top = document.getElementById('verChip');
    if (chip) chip.textContent = 'v' + M.VERSION;
    if (top) top.textContent = 'v' + M.VERSION;
    modal.hidden = false;
  }

  function closeAbout() {
    document.getElementById('aboutModal').hidden = true;
  }

  function bindTopbar() {
    document.getElementById('verChip').textContent = 'v' + M.VERSION;
    document.getElementById('aboutVer').textContent = 'v' + M.VERSION;
    document.getElementById('btnAbout').addEventListener('click', openAbout);
    document.getElementById('aboutClose').addEventListener('click', closeAbout);
    document.getElementById('aboutModal').addEventListener('click', function (e) {
      if (e.target === this) closeAbout();
    });

    document.getElementById('opClose').addEventListener('click', closeOutpaint);
    document.getElementById('opCancel').addEventListener('click', closeOutpaint);
    document.getElementById('opApply').addEventListener('click', applyOutpaint);
    document.getElementById('outpaintModal').addEventListener('click', function (e) {
      if (e.target === this) closeOutpaint();
    });
    document.getElementById('btnResetProj').addEventListener('click', resetProject);
    document.getElementById('btnSaveProj').addEventListener('click', saveProject);
    document.getElementById('btnOpenProj').addEventListener('click', function () {
      els.fileProject.click();
    });
    els.fileProject.addEventListener('change', function () {
      if (els.fileProject.files && els.fileProject.files[0]) openProject(els.fileProject.files[0]);
      els.fileProject.value = '';
    });

    els.fileImage.addEventListener('change', function () {
      if (els.fileImage.files && els.fileImage.files.length) importFiles(els.fileImage.files);
      els.fileImage.value = '';
    });

    document.getElementById('btnExportOne').addEventListener('click', function () {
      var slot = M.slot();
      if (!slot) return;
      exportOne(slot).then(function () {
        toast('已导出 ' + (slot.file || slot.label) + '.png');
      });
    });
    document.getElementById('btnExportAll').addEventListener('click', exportAll);

    document.getElementById('btnAddSlot').addEventListener('click', addSlot);
    document.getElementById('btnSyncGroup').addEventListener('click', syncGroup);
    document.getElementById('btnClearSlot').addEventListener('click', clearSlot);

    document.getElementById('btnAddImage').addEventListener('click', function () {
      els.fileImage.click();
    });
    document.getElementById('btnAddGradient').addEventListener('click', addGradientLayer);
    document.getElementById('btnAddSolid').addEventListener('click', addSolidLayer);

    document.getElementById('btnDocReset').addEventListener('click', function () {
      var tpl = M.templateById(M.state.templateId);
      setDocSize(tpl.w, tpl.h);
    });

    els.docW.addEventListener('change', function () {
      setDocSize(parseInt(els.docW.value, 10) || M.doc().w, M.doc().h);
    });
    els.docH.addEventListener('change', function () {
      setDocSize(M.doc().w, parseInt(els.docH.value, 10) || M.doc().h);
    });

    els.docBg.addEventListener('input', function () {
      var doc = M.doc();
      doc.bg = els.docBg.value;
      els.docBgText.value = doc.bg;
      R.invalidate();
      R.paint();
    });
    els.docBg.addEventListener('change', autosave);

    els.docBgText.addEventListener('change', function () {
      var v = els.docBgText.value.trim();
      if (!/^#?[0-9a-fA-F]{6}$/.test(v)) {
        els.docBgText.value = M.doc().bg;
        return;
      }
      if (v[0] !== '#') v = '#' + v;
      var doc = M.doc();
      doc.bg = v.toLowerCase();
      els.docBg.value = doc.bg;
      els.docBgText.value = doc.bg;
      R.invalidate();
      R.paint();
      autosave();
    });
  }

  function setTool(t) {
    M.state.tool = t;
    var tools = els.stage.querySelectorAll('.tool');
    for (var i = 0; i < tools.length; i++) {
      tools[i].classList.toggle('on', tools[i].dataset.tool === t);
    }
    els.view.style.cursor = '';
    els.view.classList.toggle('grad', t === 'gradient');
  }

  function bindStage() {
    var tools = els.stage.querySelectorAll('.tool');
    for (var i = 0; i < tools.length; i++) {
      tools[i].addEventListener('click', function () {
        setTool(this.dataset.tool);
      });
    }

    document.getElementById('btnZoomOut').addEventListener('click', function () {
      var c = stageCenter();
      zoomAt(M.state.view.scale / 1.25, c.x, c.y);
    });
    document.getElementById('btnZoomIn').addEventListener('click', function () {
      var c = stageCenter();
      zoomAt(M.state.view.scale * 1.25, c.x, c.y);
    });
    document.getElementById('btnZoomFit').addEventListener('click', fitView);
    document.getElementById('btnZoom100').addEventListener('click', function () {
      var c = stageCenter();
      zoomAt(1, c.x, c.y);
    });

    els.chkGuides.addEventListener('change', function () {
      M.state.view.guides = els.chkGuides.checked;
      R.paint();
    });

    els.chkPreview.addEventListener('change', function () {
      M.state.view.preview = els.chkPreview.checked;
      R.paint();
    });

    els.chkOverlay.addEventListener('change', function () {
      var ov = M.doc().overlay;
      ov.visible = els.chkOverlay.checked;
      R.paint();
      autosave();
    });

    els.overlayAlpha.addEventListener('input', function () {
      var ov = M.doc().overlay;
      ov.alpha = parseInt(els.overlayAlpha.value, 10) / 100;
      R.paint();
    });
    els.overlayAlpha.addEventListener('change', autosave);

    document.getElementById('btnOverlayPick').addEventListener('click', function () {
      els.fileOverlay.click();
    });
    els.fileOverlay.addEventListener('change', function () {
      var f = els.fileOverlay.files && els.fileOverlay.files[0];
      els.fileOverlay.value = '';
      if (!f) return;
      M.addImageFromFile(f).then(function (rec) {
        var doc = M.doc();
        doc.overlay.srcId = rec.id;
        doc.overlay.visible = true;
        doc.overlay.alpha = parseInt(els.overlayAlpha.value, 10) / 100;
        els.chkOverlay.checked = true;
        els.chkOverlay.disabled = false;
        R.paint();
        autosave();
        toast('参考图已叠加，可拖动透明度滑块对齐');
      });
    });

    document.getElementById('btnUndo').addEventListener('click', doUndo);
    document.getElementById('btnRedo').addEventListener('click', doRedo);

    els.view.addEventListener('pointerdown', onPointerDown);
    els.view.addEventListener('pointermove', onPointerMove);
    els.view.addEventListener('pointerup', onPointerUp);
    els.view.addEventListener('pointercancel', onPointerUp);
    els.view.addEventListener('contextmenu', function (e) { e.preventDefault(); });

    els.stage.addEventListener('wheel', function (e) {
      e.preventDefault();
      var cur = M.layer();
      if (e.altKey && cur && cur.type === 'image') {
        var k = e.deltaY < 0 ? 1.03 : 1 / 1.03;
        M.beginEdit();
        cur.sx *= k;
        cur.sy *= k;
        clearTimeout(wheelEditTimer);
        wheelEditTimer = setTimeout(function () {
          commit();
          refreshProps();
        }, 420);
        schedulePaint();
        return;
      }
      var factor = Math.exp(-e.deltaY * 0.0016);
      zoomAt(M.state.view.scale * factor, e.clientX, e.clientY);
    }, { passive: false });

    var dragDepth = 0;
    window.addEventListener('dragenter', function (e) {
      if (!e.dataTransfer || Array.prototype.indexOf.call(e.dataTransfer.types, 'Files') < 0) return;
      dragDepth += 1;
      els.dropzone.classList.add('on');
    });
    window.addEventListener('dragover', function (e) {
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
      e.preventDefault();
    });
    window.addEventListener('dragleave', function () {
      dragDepth -= 1;
      if (dragDepth <= 0) {
        dragDepth = 0;
        els.dropzone.classList.remove('on');
      }
    });
    window.addEventListener('drop', function (e) {
      e.preventDefault();
      dragDepth = 0;
      els.dropzone.classList.remove('on');
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
        importFiles(e.dataTransfer.files);
      }
    });
  }

  function doUndo() {
    if (M.undo()) {
      R.invalidate();
      refreshAll();
      autosave();
    } else {
      toast('没有可撤销的操作');
    }
  }

  function doRedo() {
    if (M.redo()) {
      R.invalidate();
      refreshAll();
      autosave();
    } else {
      toast('没有可重做的操作');
    }
  }

  function bindKeys() {
    window.addEventListener('keydown', function (e) {
      var tag = (document.activeElement && document.activeElement.tagName) || '';
      var typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      var key = String(e.key || '').toLowerCase();

      // 扩图弹窗打开时，仅响应 Esc 关闭
      var opMask = document.getElementById('outpaintModal');
      if (opMask && !opMask.hidden) {
        if (key === 'escape') {
          e.preventDefault();
          closeOutpaint();
        }
        return;
      }

      // 关于弹窗打开时，仅响应 Esc 关闭
      var aboutMask = document.getElementById('aboutModal');
      if (aboutMask && !aboutMask.hidden) {
        if (key === 'escape') {
          e.preventDefault();
          closeAbout();
        }
        return;
      }

      // 空格：按住即可拖动整个画布（与 PS 一致）
      if (e.code === 'Space' || e.key === ' ') {
        if (!typing) {
          e.preventDefault();
          if (!spaceHeld) {
            spaceHeld = true;
            els.view.style.cursor = '';
            els.view.classList.add('pannable');
          }
          return;
        }
      }

      if (e.ctrlKey || e.metaKey) {
        if (key === 'z') {
          e.preventDefault();
          if (e.shiftKey) doRedo(); else doUndo();
          return;
        }
        if (key === 'y') {
          e.preventDefault();
          doRedo();
          return;
        }
        if (key === 's') {
          e.preventDefault();
          saveProject();
          return;
        }
        if (key === 'e') {
          e.preventDefault();
          var slot = M.slot();
          if (slot) {
            exportOne(slot).then(function () {
              toast('已导出 ' + (slot.file || slot.label) + '.png');
            });
          }
          return;
        }
        if (key === 'i') {
          e.preventDefault();
          els.fileImage.click();
          return;
        }
        if (key === 'd') {
          e.preventDefault();
          duplicateLayer();
          return;
        }
        if (key === 'c' && !typing) {
          e.preventDefault();
          copyLayer();
          return;
        }
        if (key === 'v' && !typing) {
          e.preventDefault();
          pasteLayer(e.shiftKey);
          return;
        }
        if (key === '0') {
          e.preventDefault();
          fitView();
          return;
        }
        if (key === '1') {
          e.preventDefault();
          var c = stageCenter();
          zoomAt(1, c.x, c.y);
          return;
        }
      }

      if (typing) return;

      if (key === 'v') { setTool('move'); return; }
      if (key === 'g') { setTool('gradient'); return; }

      if (key === 'delete' || key === 'backspace') {
        var L = M.layer();
        if (L) {
          e.preventDefault();
          deleteLayer(L.id);
        }
        return;
      }

      if (key === 'escape') {
        M.state.activeLayerId = null;
        refreshLayers();
        refreshProps();
        R.paint();
        return;
      }

      if (key.indexOf('arrow') === 0) {
        var L2 = M.layer();
        if (!L2 || L2.type !== 'image') return;
        e.preventDefault();
        var step = e.shiftKey ? 10 : 1;
        M.beginEdit();
        if (key === 'arrowleft') L2.x -= step;
        if (key === 'arrowright') L2.x += step;
        if (key === 'arrowup') L2.y -= step;
        if (key === 'arrowdown') L2.y += step;
        M.endEdit();
        schedulePaint();
      }
    });

    window.addEventListener('keyup', function (e) {
      if (e.code === 'Space' || e.key === ' ') {
        spaceHeld = false;
        els.view.style.cursor = '';
        els.view.classList.remove('pannable');
      }
    });

    window.addEventListener('blur', function () {
      spaceHeld = false;
      els.view.style.cursor = '';
      els.view.classList.remove('pannable');
    });
  }

  /* ---------- 启动 ---------- */
  function startFresh() {
    M.state.docs = {};
    M.state.images = {};
    M.state.templateId = 'achievement';
    M.ensureDoc('achievement');
    M.state.activeSlotId = null;
    M.state.activeLayerId = null;
    M.repairSelection();
    M.resetHistory();
    R.invalidate();
    fitView();
    refreshAll();
  }

  function init() {
    cacheDom();
    R.setViewCanvas(els.view);
    buildTabs();
    bindTopbar();
    bindStage();
    bindKeys();

    var raw = null;
    try { raw = localStorage.getItem(LS_KEY); } catch (e) { raw = null; }

    if (raw) {
      try {
        var data = JSON.parse(raw);
        applyProject(data, true).then(function () {
          toast('已恢复上次编辑的内容');
        }).catch(startFresh);
      } catch (e) {
        startFresh();
      }
    } else {
      startFresh();
    }

    window.addEventListener('resize', function () {
      if (M.state.view.fit) fitView();
      else R.paint();
    });

    window.addEventListener('beforeunload', function (e) {
      var hasArt = Object.keys(M.state.docs).some(function (id) {
        return (M.state.docs[id].slots || []).some(function (s) { return s.layers.length > 0; });
      });
      if (hasArt) {
        e.preventDefault();
        e.returnValue = '';
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
