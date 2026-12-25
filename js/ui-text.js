/* ===== SNH Backdrop Studio · 交互与界面 · 文字 / 添加图层 / 复制粘贴 / 同步 / 通知选择 ===== */
(function () {
  'use strict';

  var SNH = window.SNH;
  var M = SNH.model;
  var R = SNH.render;
  var _ = (SNH._ui = SNH._ui || {});
  var KIND = _.KIND;
  var autosave = _.autosave;
  var block = _.block;
  var borderColorRow = _.borderColorRow;
  var btnRow = _.btnRow;
  var commit = _.commit;
  var focusLayer = _.focusLayer;
  var h = _.h;
  var hint = _.hint;
  var refreshAll = _.refreshAll;
  var refreshLayers = _.refreshLayers;
  var refreshProps = _.refreshProps;
  var refreshThumbs = _.refreshThumbs;
  var schedulePaint = _.schedulePaint;
  var selectRow = _.selectRow;
  var sliderRow = _.sliderRow;
  var toast = _.toast;

  /* ---------- 文字图层属性 ---------- */
  var LEGACY_TEXT_FONTS = {
    mashan: 'kaiti', longcang: 'kaiti', zhimang: 'kaiti',
    kuaile: 'yahei', huangyou: 'yahei', xiaowei: 'serif',
    heavy: 'sans', round: 'youyuan', xingkai: 'kaiti', xinwei: 'kaiti',
    hupo: 'sans', caiyun: 'sans', mono: 'yahei'
  };

  function textFontKey(v) {
    if (!v) return 'sans';
    if (LEGACY_TEXT_FONTS[v]) return LEGACY_TEXT_FONTS[v];
    for (var i = 0; i < M.TEXT_FONTS.length; i++) {
      if (M.TEXT_FONTS[i][0] === v) return v;
    }
    return 'sans';
  }

  function buildTextProps(host, L, doc) {
    var b = block('文字');

    var area = document.createElement('textarea');
    area.className = 'text textarea';
    area.rows = 3;
    area.value = L.text == null ? '' : L.text;
    area.placeholder = '输入文字，支持回车换行';
    area.title = '输入要显示的文字，支持回车换行';
    var areaDirty = false;
    area.addEventListener('input', function () {
      if (!areaDirty) {
        M.beginEdit();
        areaDirty = true;
      }
      L.text = area.value;
      schedulePaint();
    });
    area.addEventListener('change', function () {
      L.text = area.value;
      areaDirty = false;
      commit();
      refreshThumbs();
    });
    b.body.appendChild(area);

    b.body.appendChild(selectRow('字体', M.TEXT_FONTS, textFontKey(L.font), function (v) {
      L.font = v;
    }));

    b.body.appendChild(btnRow([
      {
        label: '加粗', on: !!L.bold, title: '加粗文字',
        run: function () { L.bold = !L.bold; }
      },
      {
        label: '斜体', on: !!L.italic, title: '斜体文字',
        run: function () { L.italic = !L.italic; }
      }
    ]));

    b.body.appendChild(btnRow([
      {
        label: '左对齐', on: L.align === 'left', title: '文字左对齐',
        run: function () { L.align = 'left'; }
      },
      {
        label: '居中', on: (L.align || 'center') === 'center', title: '文字居中',
        run: function () { L.align = 'center'; }
      },
      {
        label: '右对齐', on: L.align === 'right', title: '文字右对齐',
        run: function () { L.align = 'right'; }
      }
    ]));

    b.body.appendChild(sliderRow({
      label: '字号',
      min: 8, max: 400, step: 1,
      value: Math.round(Number(L.size) || 40),
      format: function (v) { return Math.round(v) + 'px'; },
      get: function () { return Math.round(Number(L.size) || 40); },
      onInput: function (v) {
        var oldS = Math.max(4, Number(L.size) || 40);
        var ns = Math.max(4, v);
        if (L.strokeW != null && Number(L.strokeW) > 0) {
          L.strokeW = Math.max(0.5, Number(L.strokeW) * (ns / oldS));
        }
        L.size = ns;
      }
    }));

    b.body.appendChild(sliderRow({
      label: '行距',
      min: 0.8, max: 2.5, step: 0.05,
      value: Math.max(0.8, Math.min(2.5, Number(L.lineH) || 1.25)),
      format: function (v) { return v.toFixed(2) + '×'; },
      get: function () { return Number(L.lineH) || 1.25; },
      onInput: function (v) { L.lineH = Math.max(0.6, v); }
    }));

    b.body.appendChild(sliderRow({
      label: '旋转',
      min: -180, max: 180, step: 1,
      value: Math.round(Number(L.rot) || 0),
      format: function (v) { return Math.round(v) + '°'; },
      get: function () { return Math.round(Number(L.rot) || 0); },
      onInput: function (v) { L.rot = v; }
    }));

    b.body.appendChild(borderColorRow('文字颜色', L.color || '#ffffff', function (v) {
      M.beginEdit();
      L.color = v;
      schedulePaint();
    }));

    var sw = h('div', 'swatches border-swatches');
    M.TEXT_COLORS.forEach(function (t) {
      var s = h('button', 'swatch' + (String(L.color || '').toLowerCase() === t.hex.toLowerCase() ? ' on' : ''));
      s.type = 'button';
      s.title = t.name;
      s.style.background = t.hex;
      s.addEventListener('click', function () {
        M.beginEdit();
        L.color = t.hex;
        M.endEdit();
        refreshProps();
        refreshThumbs();
        R.paint();
        autosave();
      });
      sw.appendChild(s);
    });
    b.body.appendChild(sw);

    b.body.appendChild(btnRow([
      {
        label: '描边', on: L.stroke === true, title: '开启 / 关闭文字描边，避免在浅色或复杂背景上看不清',
        run: function () { L.stroke = !L.stroke; }
      }
    ]));

    var swInit = L.strokeW == null ? 6 : Math.max(0, Number(L.strokeW) || 0);
    b.body.appendChild(sliderRow({
      label: '描边粗细',
      min: 0, max: 30, step: 1,
      value: Math.round(swInit),
      format: function (v) { return Math.round(v) + 'px'; },
      get: function () { return Math.round(L.strokeW == null ? 6 : (Number(L.strokeW) || 0)); },
      onInput: function (v) { L.strokeW = Math.max(0, v); }
    }));

    b.body.appendChild(borderColorRow('描边颜色', L.strokeColor || '#000000', function (v) {
      M.beginEdit();
      L.strokeColor = v;
      schedulePaint();
    }));

    var stw = h('div', 'swatches border-swatches');
    M.STROKE_COLORS.forEach(function (t) {
      var s2 = h('button', 'swatch' + (String(L.strokeColor || '#000000').toLowerCase() === t.hex.toLowerCase() ? ' on' : ''));
      s2.type = 'button';
      s2.title = t.name;
      s2.style.background = t.hex;
      s2.addEventListener('click', function () {
        M.beginEdit();
        L.strokeColor = t.hex;
        M.endEdit();
        refreshProps();
        refreshThumbs();
        R.paint();
        autosave();
      });
      stw.appendChild(s2);
    });
    b.body.appendChild(stw);

    b.body.appendChild(hint('在画布上点文字即可选中并拖动；拖动四角 / 边中点手柄可等比调整字号，顶部圆形手柄可旋转。字体使用系统自带中文字体，无需额外下载；开启「描边」并调整粗细、颜色后，文字在浅色或复杂背景上也能看清。文字内容支持多行，导出时会一并绘制到成品图中。'));
    host.appendChild(b.root);
  }

  /* ---------- 图层增删 ---------- */
  function addGradientLayer() {
    var slot = M.slot();
    var doc = M.canvasDoc(slot, M.doc());
    M.beginEdit();
    var cfg = M.defaultGradientConfig(doc);
    cfg.name = M.nextLayerName(slot, '渐变');
    var g = M.makeGradientLayer(doc, cfg);
    slot.layers.push(g);
    focusLayer(g.id);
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
    focusLayer(s.id);
    M.endEdit();
    refreshLayers();
    refreshThumbs();
    refreshProps();
    R.paint();
    autosave();
  }

  function addBorderLayer() {
    var slot = M.slot();
    var doc = M.canvasDoc(slot, M.doc());
    M.beginEdit();
    var b = M.makeBorderLayer(doc, slot && slot.key);
    b.name = M.nextLayerName(slot, '边框');
    slot.layers.push(b);
    focusLayer(b.id);
    M.endEdit();
    R.hideSelection = false;
    R.invalidate();
    refreshLayers();
    refreshThumbs();
    refreshProps();
    R.paint();
    autosave();
  }

  function addLineLayer() {
    var slot = M.slot();
    var doc = M.canvasDoc(slot, M.doc());
    M.beginEdit();
    var l = M.makeLineLayer(doc);
    l.name = M.nextLayerName(slot, '线条');
    slot.layers.push(l);
    focusLayer(l.id);
    M.endEdit();
    R.hideSelection = false;
    R.invalidate();
    refreshLayers();
    refreshThumbs();
    refreshProps();
    R.paint();
    autosave();
  }

  function addTextLayer() {
    var slot = M.slot();
    var doc = M.canvasDoc(slot, M.doc());
    if (!slot) return;
    M.beginEdit();
    var t = M.makeTextLayer(doc);
    t.name = M.nextLayerName(slot, '文字');
    slot.layers.push(t);
    focusLayer(t.id);
    M.endEdit();
    R.hideSelection = false;
    R.invalidate();
    refreshLayers();
    refreshThumbs();
    refreshProps();
    R.paint();
    autosave();
    toast('已添加文字图层：在右侧编辑内容');
  }

  function addBackdropLayer() {
    var slot = M.slot();
    var doc = M.canvasDoc(slot, M.doc());
    M.beginEdit();
    var bd = M.makeBackdropLayer(doc);
    bd.name = M.nextLayerName(slot, '衬底');
    slot.layers.push(bd);
    focusLayer(bd.id);
    M.endEdit();
    R.hideSelection = false;
    R.invalidate();
    refreshLayers();
    refreshThumbs();
    refreshProps();
    R.paint();
    autosave();
  }

  function addDecoLayer() {
    var slot = M.slot();
    var doc = M.canvasDoc(slot, M.doc());
    if (!slot) return;
    M.beginEdit();
    var d = M.makeDecoLayer(doc);
    d.name = M.nextLayerName(slot, '装饰');
    slot.layers.push(d);
    focusLayer(d.id);
    M.endEdit();
    R.hideSelection = false;
    R.invalidate();
    refreshLayers();
    refreshThumbs();
    refreshProps();
    R.paint();
    autosave();
    toast('已添加装饰图层：在右侧选择 21 种边框纹样');
  }

  function addAtmosLayer() {
    var slot = M.slot();
    var doc = M.canvasDoc(slot, M.doc());
    if (!slot) return;
    M.beginEdit();
    var a = M.makeAtmosLayer(doc);
    a.name = M.nextLayerName(slot, '氛围');
    slot.layers.push(a);
    focusLayer(a.id);
    M.endEdit();
    R.hideSelection = false;
    R.invalidate();
    refreshLayers();
    refreshThumbs();
    refreshProps();
    R.paint();
    autosave();
    toast('已添加氛围装饰图层：在右侧选择 18 种氛围样式');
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
    focusLayer(copy.id);
    M.endEdit();
    refreshLayers();
    refreshThumbs();
    refreshProps();
    R.paint();
    autosave();
  }

  /* 图层复制 / 粘贴：剪贴板存图层数据（支持多选一起复制），可跨「组内图片」甚至跨模板互通 */
  var layerClip = [];

  function copyLayer() {
    var selected = M.selectedLayers();
    if (!selected.length) {
      var active = M.layer();
      if (active) selected = [active];
    }
    if (!selected.length) {
      toast('先选中一个图层再复制', 'err');
      return;
    }
    layerClip = JSON.parse(JSON.stringify(selected));
    toast(selected.length > 1
      ? ('已复制选中的 ' + selected.length + ' 个图层的全部数据')
      : ('已复制' + KIND[selected[0].type] + '图层的全部数据'));
  }

  function pasteLayer(ontoSameType) {
    if (!layerClip || !layerClip.length) {
      toast('剪贴板是空的，先用 Ctrl+C 复制图层', 'err');
      return;
    }
    var slot = M.slot();
    if (!slot) return;
    var doc = M.canvasDoc(slot, M.doc());
    var items = JSON.parse(JSON.stringify(layerClip));
    for (var vi = 0; vi < items.length; vi++) {
      if (items[vi].type === 'image' && !M.imgOf(items[vi].srcId)) {
        toast('这张图片的数据已丢失，请重新导入', 'err');
        return;
      }
    }

    // Ctrl+Shift+V：把复制的数据依次覆盖到选中的同类图层（支持多选，不新增图层）
    if (ontoSameType) {
      var targets = M.selectedLayers();
      if (!targets.length && M.layer()) targets = [M.layer()];
      var used = {};
      var pairs = [];
      for (var ti = 0; ti < targets.length; ti++) {
        for (var ci = 0; ci < items.length; ci++) {
          if (!used[ci] && items[ci].type === targets[ti].type) {
            used[ci] = true;
            pairs.push({ target: targets[ti], data: items[ci] });
            break;
          }
        }
      }
      if (pairs.length) {
        M.beginEdit();
        pairs.forEach(function (p) {
          fitToDoc(p.data, doc);
          Object.keys(p.data).forEach(function (k) {
            if (k === 'id' || k === 'name' || k === 'visible') return;
            p.target[k] = p.data[k];
          });
        });
        M.endEdit();
        R.invalidate();
        refreshLayers();
        refreshThumbs();
        refreshProps();
        R.paint();
        autosave();
        toast(pairs.length > 1
          ? ('已把数据粘贴到选中的 ' + pairs.length + ' 个图层')
          : ('已把数据粘贴到「' + (pairs[0].target.name || KIND[pairs[0].target.type]) + '」'));
        return;
      }
    }

    // Ctrl+V（或没有同类图层可覆盖）→ 一次新建全部复制的图层
    M.beginEdit();
    var newIds = [];
    items.forEach(function (data) {
      fitToDoc(data, doc);
      data.id = M.uid('ly');
      slot.layers.push(data);
      newIds.push(data.id);
    });
    focusLayer(newIds[newIds.length - 1]);
    M.state.selectedLayerIds = newIds;
    M.endEdit();
    R.invalidate();
    refreshLayers();
    refreshThumbs();
    refreshProps();
    R.paint();
    autosave();
    toast(items.length > 1
      ? ('已粘贴 ' + items.length + ' 个图层到「' + (slot.label || '当前图片') + '」')
      : ('已粘贴为「' + (slot.label || '当前图片') + '」中的新图层'));
  }

  /* 跨模板时画布尺寸不同，避免粘完看不见 */
  function fitToDoc(L, doc) {
    if (L.type === 'border' || L.type === 'backdrop') {
      L.x = Math.max(0, Math.min(doc.w, L.x));
      L.y = Math.max(0, Math.min(doc.h, L.y));
      return;
    }
    if (L.type === 'line') {
      L.x = Math.max(0, Math.min(doc.w, L.x));
      L.y = Math.max(0, Math.min(doc.h, L.y));
      return;
    }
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
    var tpl = M.templateById(doc.tplId);
    var srcW = Number(slot.w) || doc.w;
    var srcH = Number(slot.h) || doc.h;
    var srcBg = slot.bg || doc.bg;
    var nonDefaultSlots = doc.slots.filter(function (s) {
      var sw = Number(s.w) || doc.w;
      var sh = Number(s.h) || doc.h;
      return sw !== tpl.w || sh !== tpl.h;
    });
    if (nonDefaultSlots.length) {
      var nonDefaultNames = nonDefaultSlots.map(function (s) {
        var sw = Number(s.w) || doc.w;
        var sh = Number(s.h) || doc.h;
        return (s.label || '未命名') + '（' + sw + ' × ' + sh + '）';
      }).join('、');
      var okSync = window.confirm(
        '以下图片的画布尺寸不是模板默认尺寸（' + tpl.w + ' × ' + tpl.h + '）：\n' + nonDefaultNames + '\n' +
        '继续同步会把当前图片的画布尺寸（' + srcW + ' × ' + srcH + '）与底色同步到本组其他图片，确定继续？'
      );
      if (!okSync) return;
    }
    // 设了「不同步」的图层视为本图专属：不复制到其他图，其他图里已设为不同步的图层也不会被清理 / 覆盖
    var srcUnlocked = slot.layers.filter(function (l) { return !l.noSync; });
    var kept = 0;
    M.beginEdit();
    doc.slots.forEach(function (s) {
      if (s.id === slot.id) return;
      s.w = srcW;
      s.h = srcH;
      s.bg = srcBg;
      var queue = srcUnlocked.map(function (l) {
        var c = JSON.parse(JSON.stringify(l));
        c.id = M.uid('ly');
        return c;
      });
      var qi = 0;
      var merged = [];
      s.layers.forEach(function (l) {
        if (l.noSync) {
          merged.push(l);
          kept++;
        } else if (qi < queue.length) {
          merged.push(queue[qi]);
          qi++;
        }
      });
      while (qi < queue.length) {
        merged.push(queue[qi]);
        qi++;
      }
      s.layers = merged;
    });
    M.endEdit();
    R.invalidate();
    refreshAll();
    autosave();
    toast(kept > 0
      ? '已同步到其他 ' + (doc.slots.length - 1) + ' 张（画布尺寸与底色已同步，保留各自不同步图层 ' + kept + ' 个，可 Ctrl+Z 撤销）'
      : '已同步到本组其他 ' + (doc.slots.length - 1) + ' 张（画布尺寸与底色已同步，可 Ctrl+Z 撤销）');
  }

  function clearSlot() {
    var slot = M.slot();
    if (!slot || !slot.layers.length) {
      toast('当前这张还没有图层');
      return;
    }
    M.beginEdit();
    slot.layers = [];
    focusLayer(null);
    M.endEdit();
    R.invalidate();
    refreshAll();
    autosave();
    toast('已清空当前图层（可 Ctrl+Z 撤销）');
  }

  /* ---------- 主题海报：添加已制作好的通知图 ---------- */
  var noticeSources = ['achievement', 'friend', 'boot'];
  var noticeAddQueue = Promise.resolve();
  var noticeOpts = { withText: true, scale44: true, edge: true };
  var noticeThumbs = [];

  function drawNoticeThumbs() {
    requestAnimationFrame(function () {
      noticeThumbs.forEach(function (t) { R.drawThumb(t.cv, t.slot, t.doc, noticeOpts.withText, noticeOpts.edge); });
    });
  }

  function openNoticePicker() {
    if (M.state.templateId !== 'poster') {
      toast('请先切换到「主题海报」', 'err');
      return;
    }
    var mask = document.getElementById('noticeModal');
    var list = document.getElementById('noticeList');
    list.innerHTML = '';
    var thumbs = [];
    var withTextCb = document.getElementById('ntWithText');
    var scaleCb = document.getElementById('ntScale44');
    var edgeCb = document.getElementById('ntEdge');
    if (withTextCb) withTextCb.checked = noticeOpts.withText;
    if (scaleCb) scaleCb.checked = noticeOpts.scale44;
    if (edgeCb) edgeCb.checked = noticeOpts.edge;
    noticeSources.forEach(function (tplId) {
      var tpl = M.templateById(tplId);
      var doc = M.ensureDoc(tplId);
      var sec = h('div', 'notice-sec');
      var head = h('div', 'notice-sec-head');
      head.appendChild(h('h4', null, tpl.label + ' · ' + tpl.short));
      var allBtn = h('button', 'mini notice-all', '全部添加');
      allBtn.type = 'button';
      allBtn.title = '把「' + tpl.label + '」的 ' + doc.slots.length + ' 张图按从上到下对齐一起加入海报';
      allBtn.addEventListener('click', function () {
        queueAddNotices(tpl, doc, doc.slots.slice(), true);
      });
      head.appendChild(allBtn);
      sec.appendChild(head);
      var grid = h('div', 'notice-grid');
      doc.slots.forEach(function (slot) {
        var card = h('button', 'notice-card');
        card.type = 'button';
        card.title = '添加「' + tpl.label + ' · ' + slot.label + '」到海报';
        var cv = document.createElement('canvas');
        card.appendChild(cv);
        card.appendChild(h('span', 'notice-name', slot.label));
        card.addEventListener('click', function () {
          queueAddNotices(tpl, doc, [slot], false);
        });
        grid.appendChild(card);
        thumbs.push({ cv: cv, slot: slot, doc: doc });
      });
      sec.appendChild(grid);
      list.appendChild(sec);
    });
    noticeThumbs = thumbs;
    mask.hidden = false;
    drawNoticeThumbs();
  }

  function closeNoticePicker() {
    var mask = document.getElementById('noticeModal');
    if (mask) mask.hidden = true;
  }

  function noticeOccupied(slot, x, y) {
    for (var i = 0; i < slot.layers.length; i++) {
      var l = slot.layers[i];
      if (l.type === 'image' && Math.abs(l.x - x) < 30 && Math.abs(l.y - y) < 30) return true;
    }
    return false;
  }

  // 把一组通知图加入海报：stack=true 时按从上到下垂直排列、水平居中对齐
  function queueAddNotices(tpl, srcDoc, srcSlots, stack) {
    var posterDoc = M.doc();
    if (!posterDoc || posterDoc.tplId !== 'poster') {
      toast('请先切换到「主题海报」', 'err');
      return;
    }
    var opts = { withText: noticeOpts.withText, scale44: noticeOpts.scale44, edge: noticeOpts.edge };
    var items = srcSlots.map(function (srcSlot) {
      var name = tpl.label + ' · ' + srcSlot.label;
      var texts = M.previewTexts(srcDoc.tplId, srcSlot.key) || ['', '', ''];
      var rawCv = opts.withText ? R.buildNotice(srcDoc, srcSlot, texts) : R.compose(srcSlot, srcDoc, true);
      // 与画布 / 实机一致的通知窗口圆角（四角透明）
      var cv = R.roundCorners(rawCv, M.cornerRadius(srcDoc));
      if (opts.edge) cv = R.addEdgeLine(cv, M.cornerRadius(srcDoc));
      return {
        slotId: srcSlot.id,
        name: name,
        texts: texts,
        w: cv.width,
        h: cv.height,
        dataUrl: cv.toDataURL('image/png')
      };
    });
    noticeAddQueue = noticeAddQueue.then(function () {
      var chain = Promise.resolve();
      items.forEach(function (it) {
        chain = chain.then(function () {
          return M.addImageFromSrc(it.dataUrl, it.name).then(function (rec) { it.rec = rec; });
        });
      });
      return chain;
    }).then(function () {
      if (M.doc() !== posterDoc) return;   // 期间切换了模板就放弃
      var slot = M.slot();
      if (!slot) return;
      var doc = M.canvasDoc(slot, posterDoc);
      var visual = [];
      M.beginEdit();
      if (stack && items.length > 1) {
        // 全部添加：按槽位顺序从上到下紧贴排列，宽度方向居中对齐；放不下时整体等比缩小
        var sc = opts.scale44 ? 0.44 : 1;
        var gap = 0;
        var sumH = 0;
        items.forEach(function (it) { sumH += it.h; });
        if (sumH * sc + gap * (items.length - 1) > doc.h - 80) {
          sc = Math.max(0.05, (doc.h - 80 - gap * (items.length - 1)) / sumH);
        }
        var totalH = sumH * sc + gap * (items.length - 1);
        var curY = (doc.h - totalH) / 2;
        items.forEach(function (it) {
          var L = M.makeImageLayer(it.rec, doc);
          L.sx = sc;
          L.sy = sc;
          L.x = doc.w / 2;
          L.y = curY + it.h * sc / 2;
          curY += it.h * sc + gap;
          L.name = it.name;
          if (opts.withText) L.notice = { tplId: srcDoc.tplId, slotId: it.slotId, texts: it.texts.slice(), edge: !!opts.edge };
          visual.push(L);
        });
      } else {
        var sc1 = opts.scale44 ? 0.44 : 1;
        items.forEach(function (it) {
          var L = M.makeImageLayer(it.rec, doc);
          L.sx = sc1;
          L.sy = sc1;
          L.name = it.name;
          if (opts.withText) L.notice = { tplId: srcDoc.tplId, slotId: it.slotId, texts: it.texts.slice(), edge: !!opts.edge };
          var x = doc.w / 2;
          var y = doc.h / 2;
          var guard = 0;
          while (noticeOccupied(slot, x, y) && guard < 12) {
            x += 44;
            y += 44;
            guard += 1;
          }
          L.x = Math.min(doc.w - 40, x);
          L.y = Math.min(doc.h - 40, y);
          visual.push(L);
        });
      }
      if (visual.length) {
        // 逆序压栈：图层列表显示顺序与画布从上到下的视觉顺序一致
        for (var vi = visual.length - 1; vi >= 0; vi--) slot.layers.push(visual[vi]);
        focusLayer(visual[0].id);
      }
      M.endEdit();
      R.invalidate();
      refreshLayers();
      refreshThumbs();
      refreshProps();
      R.paint();
      autosave();
      toast(stack && items.length > 1
        ? '已添加 ' + items.length + ' 张「' + tpl.label + '」并从上到下对齐'
        : '已添加「' + items[0].name + '」');
    }).catch(function () {
      toast('添加失败：通知图生成出错', 'err');
    });
  }

  _.addAtmosLayer = addAtmosLayer;
  _.addBackdropLayer = addBackdropLayer;
  _.addBorderLayer = addBorderLayer;
  _.addDecoLayer = addDecoLayer;
  _.addGradientLayer = addGradientLayer;
  _.addLineLayer = addLineLayer;
  _.addSolidLayer = addSolidLayer;
  _.addTextLayer = addTextLayer;
  _.buildTextProps = buildTextProps;
  _.clearSlot = clearSlot;
  _.closeNoticePicker = closeNoticePicker;
  _.copyLayer = copyLayer;
  _.drawNoticeThumbs = drawNoticeThumbs;
  _.duplicateLayer = duplicateLayer;
  _.noticeOpts = noticeOpts;
  _.openNoticePicker = openNoticePicker;
  _.pasteLayer = pasteLayer;
  _.syncGroup = syncGroup;
})();
