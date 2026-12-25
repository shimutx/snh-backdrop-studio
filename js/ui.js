/* ===== SNH Backdrop Studio · 交互与界面（核心） ===== */
(function () {
  'use strict';

  var SNH = window.SNH;
  var M = SNH.model;
  var R = SNH.render;
  var _ = (SNH._ui = SNH._ui || {});

  var els = {};
  var drag = null;
  var layerDrag = null;
  // 分组展开 / 收起状态（按分组 id 记录）
  var collapsedGroups = {};
  var slotDrag = null;
  var spaceHeld = false;
  var syncers = [];
  var autosaveTimer = 0;
  var rafId = 0;
  var LS_KEY = 'snh_backdrop_studio_v2';
  var AUTOSAVE_DELAY = 350;
  var LS_MAX_CHARS = 3500000;
  var IDB_NAME = 'snh_backdrop_studio';
  var IDB_STORE = 'autosave';
  var IDB_KEY = 'project';
  var wheelEditTimer = 0;
  // 蒙版局部补刷状态：mode = 'erase' 擦除 / 'keep' 恢复
  var maskBrush = { mode: null, radius: 30 };

  // 所有通过 beginEdit / endEdit 完成的图层修改都自动暂存，兜底覆盖各个操作入口
  var baseEndEdit = M.endEdit;
  M.endEdit = function () {
    var changed = baseEndEdit.apply(M, arguments);
    if (changed) autosave();
    return changed;
  };
  _.aspectLock = true;   // 缩放锁：开启时拖动缩放手柄与输入 W/H 都保持等比
  _.slotNameSync = true; // 组内图片：名称与导出文件名是否联动
  try {
    if (window.localStorage.getItem('snh_slot_name_sync') === '0') _.slotNameSync = false;
  } catch (e) { /* 忽略隐私模式等存储异常 */ }

  var DEFAULT_PROJECT_NAME = '未命名工程';
  var DEFAULT_DOC_TITLE = document.title;
  var projectName = DEFAULT_PROJECT_NAME;
  var projectNameInput = null;
  _.decoCustomSummaryUpdater = null;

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

  // 把选中的可移动图层整体移动 (ax, ay) 像素；返回是否实际发生了移动
  function moveSelectedBy(ax, ay) {
    var moveLayers = M.selectedLayers();
    var targets = [];
    for (var i = 0; i < moveLayers.length; i++) {
      var ml = moveLayers[i];
      if (ml.locked || !ml.visible) continue;
      if (ml.type === 'gradient' || typeof ml.x === 'number') targets.push(ml);
    }
    if (!targets.length) return false;
    M.beginEdit();
    for (var j = 0; j < targets.length; j++) {
      var t = targets[j];
      if (t.type === 'gradient') {
        t.x1 += ax;
        t.x2 += ax;
        t.y1 += ay;
        t.y2 += ay;
      } else {
        t.x += ax;
        t.y += ay;
      }
    }
    commit();
    R.invalidate();
    refreshThumbs();
    schedulePaint();
    return true;
  }

  /* ---------- 刷新界面 ---------- */
  function refreshAll() {
    refreshTabs();
    refreshSlots();
    refreshLayers();
    _.refreshProps();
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
    // 主题海报保留通用图层（图片 / 渐变 / 纯色）+ 文字，并额外提供「通知图」；通知专属的边框 / 线条 / 衬底隐藏
    // 通知模板反过来隐藏「文字」和「通知图」
    var poster = M.state.templateId === 'poster';
    ['btnAddBorder', 'btnAddLine', 'btnAddBackdrop'].forEach(function (id) {
      var b = document.getElementById(id);
      if (b) b.style.display = poster ? 'none' : '';
    });
    var txt = document.getElementById('btnAddText');
    if (txt) txt.style.display = poster ? '' : 'none';
    var nt = document.getElementById('btnAddNotice');
    if (nt) nt.hidden = !poster;
    var themeBtn = document.getElementById('btnExportTheme');
    if (themeBtn) themeBtn.style.display = poster ? 'none' : '';
    // 主题海报只保留「导出本组」时恢复普通按钮高度
    var exportStack = document.getElementById('exportStack');
    if (exportStack) exportStack.classList.toggle('single', poster);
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

      // 拖动排序：与图层列表一致，拖到目标卡片上半 / 下半决定插入到前 / 后
      card.draggable = true;
      card.addEventListener('dragstart', function (e) {
        slotDrag = { id: slot.id };
        card.classList.add('dragging');
        try {
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', slot.id);
        } catch (err) { /* 合成事件可能不带 dataTransfer */ }
      });
      card.addEventListener('dragend', function () {
        card.classList.remove('dragging');
        clearSlotDropMarks();
        slotDrag = null;
      });
      card.addEventListener('dragover', function (e) {
        if (!slotDrag) return;
        e.preventDefault();
        e.stopPropagation();
        try { e.dataTransfer.dropEffect = 'move'; } catch (err) { /* 忽略 */ }
        var r = card.getBoundingClientRect();
        var after = e.clientY - r.top > r.height / 2;
        clearSlotDropMarks();
        card.classList.add(after ? 'drop-after' : 'drop-before');
      });
      card.addEventListener('dragleave', function () {
        card.classList.remove('drop-before', 'drop-after');
      });
      card.addEventListener('drop', function (e) {
        if (!slotDrag) return;
        e.preventDefault();
        e.stopPropagation();
        var after = card.classList.contains('drop-after');
        reorderSlot(slotDrag.id, slot.id, after);
        clearSlotDropMarks();
        slotDrag = null;
      });

      host.appendChild(card);
      R.drawThumb(cv, slot, doc);
    });
  }

  function clearSlotDropMarks() {
    var cards = els.slotList.querySelectorAll('.slot');
    for (var i = 0; i < cards.length; i++) {
      cards[i].classList.remove('drop-before', 'drop-after');
    }
  }

  function reorderSlot(srcId, targetId, after) {
    var doc = M.doc();
    if (srcId === targetId) return;
    var from = -1;
    var to = -1;
    for (var i = 0; i < doc.slots.length; i++) {
      if (doc.slots[i].id === srcId) from = i;
      if (doc.slots[i].id === targetId) to = i;
    }
    if (from < 0 || to < 0 || from === to) return;
    M.beginEdit();
    var insert = after ? to + 1 : to;
    var moved = doc.slots.splice(from, 1)[0];
    if (from < insert) insert -= 1;
    doc.slots.splice(insert, 0, moved);
    M.endEdit();
    R.invalidate();
    refreshSlots();
    autosave();
  }

  function refreshThumbs() {
    var cards = els.slotList.children;
    var doc = M.doc();
    for (var i = 0; i < cards.length && i < doc.slots.length; i++) {
      var cv = cards[i].querySelector('canvas');
      if (cv) R.drawThumb(cv, doc.slots[i], doc);
    }
  }

  var KIND = { image: '图片', gradient: '渐变', solid: '纯色', border: '边框', line: '线条', backdrop: '衬底', atmos: '氛围', deco: '装饰', text: '文字' };
  var KIND_TAG = { image: '图', gradient: '渐', solid: '色', border: '框', line: '线', backdrop: '底', atmos: '氛', deco: '饰', text: '字' };

  function normalizeGroupContiguity(slot) {
    if (!slot || !slot.layers) return;
    var groups = {};
    var order = [];
    slot.layers.forEach(function (L) {
      if (L.groupId) {
        if (!groups[L.groupId]) { groups[L.groupId] = []; order.push(L.groupId); }
        groups[L.groupId].push(L);
      }
    });
    if (!order.length) return;
    var out = [];
    var used = {};
    slot.layers.forEach(function (L) {
      if (!L.groupId) { out.push(L); return; }
      if (used[L.groupId]) return;
      used[L.groupId] = true;
      groups[L.groupId].forEach(function (m) { out.push(m); });
    });
    slot.layers = out;
  }

  function groupMembers(gid) {
    var slot = M.slot();
    if (!slot) return [];
    return slot.layers.filter(function (L) { return L.groupId === gid; });
  }

  function findLayerById(slot, id) {
    if (!slot) return null;
    for (var i = 0; i < slot.layers.length; i++) if (slot.layers[i].id === id) return slot.layers[i];
    return null;
  }

  function refreshLayers() {
    var host = els.layerList;
    host.innerHTML = '';
    var slot = M.slot();
    if (!slot || !slot.layers.length) {
      host.appendChild(h('div', 'empty-tip', '本图还没有图层\n点上方「图片」导入，或直接把图片拖进画布'));
      return;
    }
    normalizeGroupContiguity(slot);
    var display = slot.layers.slice().reverse();
    var i = 0;
    while (i < display.length) {
      var L = display[i];
      if (L.groupId) {
        var gid = L.groupId;
        var members = [];
        while (i < display.length && display[i].groupId === gid) {
          members.push(display[i]);
          i++;
        }
        var collapsed = !!collapsedGroups[gid];
        var wrap = h('div', 'layer-group-wrap' + (collapsed ? ' collapsed' : ''));
        wrap.dataset.gid = gid;
        wrap.appendChild(groupRow(slot, gid, members, collapsed));
        if (!collapsed) {
          members.forEach(function (mem) {
            var row = layerRow(slot, mem, slot.layers.indexOf(mem));
            row.classList.add('in-group');
            wrap.appendChild(row);
          });
        }
        host.appendChild(wrap);
      } else {
        host.appendChild(layerRow(slot, L, slot.layers.indexOf(L)));
        i++;
      }
    }
  }

  function groupRow(slot, gid, members, collapsed) {
    var first = members[0];
    var row = h('div', 'layer-group');
    row.dataset.gid = gid;
    row.draggable = true;
    var tog = h('button', 'lg-toggle' + (collapsed ? ' collapsed' : ''));
    tog.type = 'button';
    tog.title = collapsed ? '展开分组图层' : '收起分组图层';
    tog.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
    tog.innerHTML = '<svg class="lg-caret" viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M4 6.2 8 10.2l4-4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    tog.addEventListener('click', function (e) {
      e.stopPropagation();
      if (collapsedGroups[gid]) delete collapsedGroups[gid];
      else collapsedGroups[gid] = true;
      refreshLayers();
    });
    row.appendChild(tog);
    var nm = h('span', 'lg-name', (first.groupName || '分组') + ' (' + members.length + ')');
    nm.title = '点击选中整组；在右侧操作栏可重命名分组';
    row.appendChild(nm);
    var eye = h('button', 'lg-btn', '可视/隐藏');
    eye.type = 'button';
    eye.title = '一起显示或隐藏整组图层';
    eye.addEventListener('click', function (e) {
      e.stopPropagation();
      var mem = groupMembers(gid);
      var anyOn = false;
      mem.forEach(function (m) { if (m.visible) anyOn = true; });
      M.beginEdit(anyOn ? '隐藏分组' : '显示分组');
      mem.forEach(function (m) { m.visible = !anyOn; });
      M.endEdit();
      R.invalidate();
      refreshLayers();
      refreshThumbs();
      R.paint();
      autosave();
    });
    row.appendChild(eye);
    var ug = h('button', 'lg-btn', '解组');
    ug.type = 'button';
    ug.title = '取消这个分组（不删除图层）';
    ug.addEventListener('click', function (e) {
      e.stopPropagation();
      ungroupById(gid);
    });
    row.appendChild(ug);
    row.title = '点击选中整组；拖动可整组切换图层顺序；把图层拖进来可加入分组';
    row.addEventListener('click', function (e) {
      if (e.target !== row && e.target !== nm) return;
      selectGroupById(gid);
    });
    row.addEventListener('dragstart', function (e) {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'BUTTON')) {
        e.preventDefault();
        return;
      }
      layerDrag = { type: 'group', gid: gid };
      row.classList.add('dragging');
      try {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', 'grp:' + gid);
      } catch (err) { /* 忽略 */ }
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
      clearDropMarks();
      if (layerDrag.type === 'group') {
        if (layerDrag.gid === gid) return;
        var rr = row.getBoundingClientRect();
        var after = e.clientY - rr.top > rr.height / 2;
        row.classList.add(after ? 'drop-after' : 'drop-before');
      } else {
        row.classList.add('drop-into');
      }
    });
    row.addEventListener('dragleave', function () {
      row.classList.remove('drop-before', 'drop-after', 'drop-into');
    });
    row.addEventListener('drop', function (e) {
      if (!layerDrag) return;
      e.preventDefault();
      e.stopPropagation();
      var payload = layerDrag;
      var after = row.classList.contains('drop-after');
      clearDropMarks();
      layerDrag = null;
      if (payload.type === 'layer') dropLayerIntoGroup(payload.id, gid);
      else if (payload.type === 'group' && payload.gid !== gid) moveGroupRelativeToGroup(payload.gid, gid, after);
    });
    return row;
  }

  function renameGroupById(gid, rawName) {
    var members = groupMembers(gid);
    if (!members.length) return false;
    var curName = members[0].groupName || '分组';
    var v = String(rawName || '').replace(/\s+/g, ' ').trim();
    if (!v || v === curName) return false;
    M.beginEdit('重命名分组');
    groupMembers(gid).forEach(function (L) { L.groupName = v; });
    M.endEdit();
    refreshLayers();
    refreshThumbs();
    _.refreshProps();
    R.paint();
    autosave();
    toast('已重命名分组为「' + v + '」');
    return true;
  }

  function selectGroupById(gid) {
    var ids = groupMembers(gid).map(function (L) { return L.id; });
    if (!ids.length) return;
    M.state.selectedLayerIds = ids;
    M.state.activeLayerId = ids[ids.length - 1];
    R.hideSelection = false;
    maskBrush.mode = null;
    refreshLayers();
    _.refreshProps();
    R.paint();
    autosave();
    toast('已选中分组「' + ((groupMembers(gid)[0] && groupMembers(gid)[0].groupName) || '分组') + '」（' + ids.length + ' 个图层）');
  }

  function ungroupById(gid) {
    var slot = M.slot();
    if (!slot || !gid) return;
    M.beginEdit('取消编组');
    var any = false;
    slot.layers.forEach(function (L) {
      if (L.groupId === gid) {
        L.groupId = '';
        L.groupName = '';
        any = true;
      }
    });
    if (!any) { M.cancelEdit(); return; }
    M.endEdit();
    R.invalidate();
    refreshLayers();
    refreshThumbs();
    _.refreshProps();
    R.paint();
    autosave();
    toast('已取消编组');
  }

  function layerRow(slot, L, index) {
    var selectedIds = M.state.selectedLayerIds || [];
    var row = h('div', 'layer' + (selectedIds.indexOf(L.id) >= 0 ? ' on' : '') + (L.visible ? '' : ' hidden') + (L.locked ? ' locked' : '') + (L.noSync ? ' nosync' : '') + (L.groupId ? ' in-group' : ''));
    var tag = h('span', 'ltype' + (L.type === 'gradient' ? ' g' : L.type === 'solid' ? ' s' : L.type === 'border' ? ' b' : L.type === 'line' ? ' l' : L.type === 'backdrop' ? ' u' : L.type === 'atmos' ? ' n' : L.type === 'deco' ? ' d' : L.type === 'text' ? ' t' : ''), KIND_TAG[L.type]);
    row.appendChild(tag);
    row.appendChild(h('span', 'lname', L.name || KIND[L.type]));

    // 小锁：位于显示 / 隐藏按钮左侧
    var lockBtn = h('button', 'lbtn lock' + (L.locked ? ' on' : ''));
    lockBtn.title = L.locked
      ? '已锁定：画布上无法拖动 / 缩放 / 旋转或误选，点击解锁'
      : '锁定图层：防止在画布上误拖动 / 缩放 / 旋转';
    lockBtn.appendChild(h('span', 'ico'));
    lockBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      toggleLock(L);
    });
    row.appendChild(lockBtn);

    var eye = h('button', 'lbtn eye' + (L.visible ? '' : ' off'), L.visible ? '●' : '○');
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

    // 不同步锁：同步到组内时保留本图该图层，且不会复制到其他图（与编辑锁互不影响）
    var noSyncBtn = h('button', 'lbtn nosync' + (L.noSync ? ' on' : ''), '⊘');
    noSyncBtn.title = L.noSync
      ? '已设为不同步：点「同步到组内」时保留本图该图层，且不会复制到其他图；点击取消'
      : '不同步：点「同步到组内」时保留本图该图层，且不会复制到其他图';
    noSyncBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      toggleNoSync(L);
    });
    row.appendChild(noSyncBtn);

    var del = h('button', 'lbtn del');
    del.title = '删除图层';
    del.appendChild(h('span', 'ico'));
    del.addEventListener('click', function (e) {
      e.stopPropagation();
      deleteLayer(L.id);
    });
    row.appendChild(del);

    row.addEventListener('click', function (e) {
      if (e.ctrlKey || e.metaKey) toggleLayerSelection(L.id);
      else if (e.shiftKey) rangeSelectLayer(L.id);
      else selectLayer(L.id);
    });

    // 拖动排序（锁定的图层不可拖动；拖入分组会加入组，拖到非组行会移出分组）
    row.draggable = !L.locked;
    row.addEventListener('dragstart', function (e) {
      if (L.locked) {
        e.preventDefault();
        return;
      }
      layerDrag = { type: 'layer', id: L.id };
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
      if (layerDrag.type === 'layer' && layerDrag.id === L.id) return;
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
      var payload = layerDrag;
      var after = row.classList.contains('drop-after');
      clearDropMarks();
      layerDrag = null;
      if (payload.type === 'layer') dropLayerOnLayer(payload.id, L.id, after);
      else if (payload.type === 'group') moveGroupRelativeToLayer(payload.gid, L.id, after);
    });

    return row;
  }

  function clearDropMarks() {
    var elsDrop = els.layerList.querySelectorAll('.layer, .layer-group');
    for (var i = 0; i < elsDrop.length; i++) {
      elsDrop[i].classList.remove('drop-before', 'drop-after', 'drop-into');
    }
  }

  /* ---------- 图层 / 分组拖放排序 ---------- */
  function displayItemsOf(slot) {
    var display = slot.layers.slice().reverse();
    var items = [];
    var i = 0;
    while (i < display.length) {
      var L = display[i];
      if (L.groupId) {
        var gid = L.groupId;
        var arr = [];
        while (i < display.length && display[i].groupId === gid) {
          arr.push(display[i]);
          i++;
        }
        items.push({ type: 'group', gid: gid, layers: arr });
      } else {
        items.push({ type: 'layer', layer: L });
        i++;
      }
    }
    return items;
  }

  function flattenDisplayItems(items) {
    var display = [];
    items.forEach(function (it) {
      if (it.type === 'group') it.layers.forEach(function (L) { display.push(L); });
      else display.push(it.layer);
    });
    return display.reverse();
  }

  function locateLayerInItems(items, layerId) {
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      if (it.type === 'group') {
        for (var j = 0; j < it.layers.length; j++) {
          if (it.layers[j].id === layerId) return { ii: i, li: j, item: it, layer: it.layers[j] };
        }
      } else if (it.layer.id === layerId) {
        return { ii: i, li: -1, item: it, layer: it.layer };
      }
    }
    return null;
  }

  function removeLayerFromItem(items, loc) {
    if (loc.item.type === 'group') {
      loc.item.layers.splice(loc.li, 1);
      if (!loc.item.layers.length) items.splice(loc.ii, 1);
    } else {
      items.splice(loc.ii, 1);
    }
  }

  function refreshAfterLayerOrder() {
    R.invalidate();
    refreshLayers();
    refreshThumbs();
    _.refreshProps();
    R.paint();
    autosave();
  }

  function dropLayerOnLayer(srcId, targetId, after) {
    var slot = M.slot();
    if (!slot || srcId === targetId) return;
    normalizeGroupContiguity(slot);
    var items = displayItemsOf(slot);
    var src = locateLayerInItems(items, srcId);
    var tgt = locateLayerInItems(items, targetId);
    if (!src || !tgt) return;
    var srcLayer = src.layer;
    var targetGroupId = tgt.layer.groupId || '';
    var targetGroupName = tgt.layer.groupName || '';
    M.beginEdit('调整图层顺序');
    removeLayerFromItem(items, src);
    var t2 = locateLayerInItems(items, targetId);
    if (!t2) { M.cancelEdit(); return; }
    if (targetGroupId) {
      srcLayer.groupId = targetGroupId;
      srcLayer.groupName = targetGroupName;
      if (t2.item.type === 'group') {
        t2.item.layers.splice(t2.li + (after ? 1 : 0), 0, srcLayer);
      } else {
        items.splice(t2.ii + (after ? 1 : 0), 0, { type: 'layer', layer: srcLayer });
      }
    } else {
      srcLayer.groupId = '';
      srcLayer.groupName = '';
      items.splice(t2.ii + (after ? 1 : 0), 0, { type: 'layer', layer: srcLayer });
    }
    slot.layers = flattenDisplayItems(items);
    normalizeGroupContiguity(slot);
    M.endEdit();
    refreshAfterLayerOrder();
  }

  function dropLayerIntoGroup(srcId, gid) {
    var slot = M.slot();
    if (!slot) return;
    normalizeGroupContiguity(slot);
    var items = displayItemsOf(slot);
    var src = locateLayerInItems(items, srcId);
    if (!src) return;
    if (src.layer.groupId === gid) return;
    var gName = '';
    var gItem = null;
    for (var i = 0; i < items.length; i++) {
      if (items[i].type === 'group' && items[i].gid === gid) {
        gItem = items[i];
        gName = (gItem.layers[0] && gItem.layers[0].groupName) || '分组';
        break;
      }
    }
    if (!gItem) return;
    var srcLayer = src.layer;
    M.beginEdit('移入分组');
    removeLayerFromItem(items, src);
    var gItem2 = null;
    for (var j = 0; j < items.length; j++) {
      if (items[j].type === 'group' && items[j].gid === gid) { gItem2 = items[j]; break; }
    }
    if (!gItem2) { M.cancelEdit(); return; }
    srcLayer.groupId = gid;
    srcLayer.groupName = gName;
    gItem2.layers.unshift(srcLayer);
    slot.layers = flattenDisplayItems(items);
    normalizeGroupContiguity(slot);
    M.endEdit();
    refreshAfterLayerOrder();
    toast('已加入分组「' + gName + '」');
  }

  function moveGroupRelativeToGroup(dragGid, targetGid, after) {
    if (dragGid === targetGid) return;
    var slot = M.slot();
    if (!slot) return;
    normalizeGroupContiguity(slot);
    var items = displayItemsOf(slot);
    var di = -1;
    for (var i = 0; i < items.length; i++) {
      if (items[i].type === 'group' && items[i].gid === dragGid) { di = i; break; }
    }
    if (di < 0) return;
    var gItem = items.splice(di, 1)[0];
    var ti = -1;
    for (var j = 0; j < items.length; j++) {
      if (items[j].type === 'group' && items[j].gid === targetGid) { ti = j; break; }
    }
    if (ti < 0) { items.splice(di, 0, gItem); return; }
    items.splice(ti + (after ? 1 : 0), 0, gItem);
    M.beginEdit('调整分组顺序');
    slot.layers = flattenDisplayItems(items);
    normalizeGroupContiguity(slot);
    M.endEdit();
    refreshAfterLayerOrder();
  }

  function moveGroupRelativeToLayer(dragGid, targetLayerId, after) {
    var slot = M.slot();
    if (!slot) return;
    normalizeGroupContiguity(slot);
    var items = displayItemsOf(slot);
    var di = -1;
    for (var i = 0; i < items.length; i++) {
      if (items[i].type === 'group' && items[i].gid === dragGid) { di = i; break; }
    }
    if (di < 0) return;
    var gItem = items.splice(di, 1)[0];
    var tgt = locateLayerInItems(items, targetLayerId);
    if (!tgt) { items.splice(di, 0, gItem); return; }
    items.splice(tgt.ii + (after ? 1 : 0), 0, gItem);
    M.beginEdit('调整分组顺序');
    slot.layers = flattenDisplayItems(items);
    normalizeGroupContiguity(slot);
    M.endEdit();
    refreshAfterLayerOrder();
  }

  function refreshDocFields() {
    els.chkGuides.checked = !!M.state.view.guides;
    els.chkPreview.checked = !!M.state.view.preview;
  }

  function updateZoomLabel() {
    els.zoomLabel.textContent = Math.round(M.state.view.scale * 100) + '%';
  }

  /* ---------- 选择 ---------- */
  function selectSlot(id) {
    M.state.activeSlotId = id;
    focusLayer(null);
    R.hideSelection = false;
    refreshSlots();
    refreshLayers();
    _.refreshProps();
    if (M.state.view.fit) fitView();
    else R.paint();
    autosave();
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
    var tpl = M.templateById(doc.tplId);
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
      w: tpl.w,
      h: tpl.h,
      bg: M.DEFAULT_BG,
      layers: []
    };
    doc.slots.push(slot);
    M.endEdit();
    M.state.activeSlotId = slot.id;
    focusLayer(null);
    refreshAll();
    autosave();
    toast('已新增一张，可在右侧修改名称');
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
      focusLayer(null);
    }
    refreshAll();
    autosave();
    toast('已删除该图（可 Ctrl+Z 撤销）');
  }

  function batchRenameSlots() {
    var doc = M.doc();
    var input = window.prompt('批量重命名：输入基础名称（如：剑星，或指定起始序号：剑星 (09)）\n将命名为 剑星 (01)、剑星 (02)… 或 剑星 (09)、剑星 (10)…', '');
    if (input === null) return;
    var raw = String(input || '').replace(/[\\/:*?"<>|]/g, '_').trim();
    if (!raw) return;
    // 支持「名称 (09)」形式：以括号内序号作为起始编号，第一个就命名为该名称并继续递增
    var start = 1;
    var base = raw;
    var m = raw.match(/^(.*?)\s*[（(]\s*(\d+)\s*[)）]\s*$/);
    if (m && m[1].trim()) {
      base = m[1].trim();
      start = parseInt(m[2], 10);
    }
    function numText(n) {
      return n < 10 ? '0' + n : String(n);
    }
    M.beginEdit();
    doc.slots.forEach(function (s, i) {
      var nm = base + ' (' + numText(start + i) + ')';
      s.label = nm;
      s.file = nm;
    });
    M.endEdit();
    refreshAll();
    autosave();
    toast('已批量重命名为 ' + base + ' (' + numText(start) + ')…');
  }

  function focusLayer(id) {
    M.state.activeLayerId = id || null;
    M.state.selectedLayerIds = id ? [id] : [];
  }

  function selectLayer(id) {
    focusLayer(id);
    R.hideSelection = false;
    refreshLayers();
    _.refreshProps();
    R.paint();
    autosave();
  }

  /* Ctrl 点击：增减单个图层选择 */
  function toggleLayerSelection(id) {
    var ids = (M.state.selectedLayerIds || []).slice();
    var i = ids.indexOf(id);
    if (i >= 0) ids.splice(i, 1); else ids.push(id);
    M.state.selectedLayerIds = ids;
    if (!ids.length) M.state.activeLayerId = null;
    else if (ids.indexOf(id) >= 0) M.state.activeLayerId = id;
    else M.state.activeLayerId = ids[ids.length - 1];
    R.hideSelection = false;
    refreshLayers();
    _.refreshProps();
    R.paint();
    autosave();
  }

  function layerDisplayOrder() {
    var slot = M.slot();
    return slot ? slot.layers.slice().reverse() : [];
  }

  /* Shift 点击：从锚点图层到当前图层连选 */
  function rangeSelectLayer(id) {
    var order = layerDisplayOrder();
    var clicked = -1;
    var anchor = -1;
    for (var i = 0; i < order.length; i++) {
      if (order[i].id === id) clicked = i;
      if (order[i].id === M.state.activeLayerId) anchor = i;
    }
    if (clicked < 0) return;
    if (anchor < 0) {
      selectLayer(id);
      return;
    }
    var a = Math.min(anchor, clicked);
    var b = Math.max(anchor, clicked);
    var ids = [];
    for (var j = a; j <= b; j++) ids.push(order[j].id);
    M.state.selectedLayerIds = ids;
    M.state.activeLayerId = order[anchor].id;
    R.hideSelection = false;
    refreshLayers();
    _.refreshProps();
    R.paint();
    autosave();
  }

  function toggleLock(L) {
    if (!L) return;
    M.beginEdit();
    L.locked = !L.locked;
    M.endEdit();
    refreshLayers();
    _.refreshProps();
    R.paint();
    autosave();
    toast(L.locked ? '已锁定图层（画布上不可移动 / 缩放 / 旋转）' : '已解锁图层');
  }

  function toggleNoSync(L) {
    if (!L) return;
    M.beginEdit();
    L.noSync = !L.noSync;
    M.endEdit();
    refreshLayers();
    _.refreshProps();
    R.paint();
    autosave();
    toast(L.noSync ? '已设为不同步（同步到组内时保留本图，不会复制出去）' : '已取消不同步');
  }

  /* ---------- 图层分组 / 对齐与分布 ---------- */
  function groupSelectedLayers() {
    var sel = M.selectedLayers();
    if (sel.length < 2) {
      toast('按住 Ctrl 多选至少 2 个图层再编组', 'err');
      return;
    }
    var slot = M.slot();
    var used = {};
    slot.layers.forEach(function (L) { if (L.groupName) used[L.groupName] = 1; });
    var n = 1;
    while (used['分组 ' + n]) n++;
    var gid = M.uid('grp');
    var gname = '分组 ' + n;
    M.beginEdit('编组图层');
    sel.forEach(function (L) { L.groupId = gid; L.groupName = gname; });
    normalizeGroupContiguity(slot);
    M.endEdit();
    R.invalidate();
    refreshLayers();
    refreshThumbs();
    _.refreshProps();
    R.paint();
    autosave();
    toast('已编组为「' + gname + '」，可在右侧操作栏修改分组名称');
  }

  function ungroupSelectedLayers() {
    var sel = M.selectedLayers();
    var gids = {};
    sel.forEach(function (L) { if (L.groupId) gids[L.groupId] = 1; });
    var keys = Object.keys(gids);
    if (!keys.length) { toast('所选图层不在任何分组中', 'err'); return; }
    M.beginEdit('取消编组');
    var slot = M.slot();
    slot.layers.forEach(function (L) {
      if (gids[L.groupId]) { L.groupId = ''; L.groupName = ''; }
    });
    M.endEdit();
    R.invalidate();
    refreshLayers();
    refreshThumbs();
    _.refreshProps();
    R.paint();
    autosave();
    toast('已取消编组');
  }

  function alignSelectedLayers(mode) {
    var slot = M.slot();
    if (!slot) return;
    var selAll = M.selectedLayers();
    if (selAll.some(function (L) { return L.locked; })) {
      toast('所选图层包含锁定图层，请先解锁后再对齐', 'err');
      return;
    }
    var doc = M.canvasDoc(slot, M.doc());
    var list = [];
    selAll.forEach(function (L) {
      var bb = R.layerBBox(L);
      if (bb) list.push({ L: L, bb: bb });
    });
    if (list.length < 2) { toast('请先按住 Ctrl 多选至少 2 个可对齐的图层', 'err'); return; }
    M.beginEdit('对齐图层');
    list.forEach(function (it) {
      var bb = it.bb;
      var dx = 0, dy = 0;
      if (mode === 'left') dx = -bb.x;
      else if (mode === 'hcenter') dx = doc.w / 2 - (bb.x + bb.w / 2);
      else if (mode === 'right') dx = doc.w - (bb.x + bb.w);
      else if (mode === 'top') dy = -bb.y;
      else if (mode === 'vcenter') dy = doc.h / 2 - (bb.y + bb.h / 2);
      else if (mode === 'bottom') dy = doc.h - (bb.y + bb.h);
      if (dx || dy) { it.L.x += dx; it.L.y += dy; }
    });
    M.endEdit();
    R.invalidate();
    refreshLayers();
    refreshThumbs();
    _.refreshProps();
    R.paint();
    autosave();
    toast('已对齐所选图层');
  }

  function distributeSelectedLayers(axis) {
    var slot = M.slot();
    if (!slot) return;
    var selAll = M.selectedLayers();
    if (selAll.some(function (L) { return L.locked; })) {
      toast('所选图层包含锁定图层，请先解锁后再等距分布', 'err');
      return;
    }
    var list = [];
    selAll.forEach(function (L) {
      var bb = R.layerBBox(L);
      if (bb) list.push({ L: L, bb: bb });
    });
    if (list.length < 3) { toast('请先按住 Ctrl 多选至少 3 个图层再等距分布', 'err'); return; }
    if (axis === 'h') {
      list.sort(function (a, b) { return (a.bb.x + a.bb.w / 2) - (b.bb.x + b.bb.w / 2); });
    } else {
      list.sort(function (a, b) { return (a.bb.y + a.bb.h / 2) - (b.bb.y + b.bb.h / 2); });
    }
    M.beginEdit(axis === 'h' ? '水平等距分布' : '垂直等距分布');
    var first = list[0], last = list[list.length - 1];
    var start = axis === 'h' ? first.bb.x + first.bb.w / 2 : first.bb.y + first.bb.h / 2;
    var end = axis === 'h' ? last.bb.x + last.bb.w / 2 : last.bb.y + last.bb.h / 2;
    var step = (end - start) / (list.length - 1);
    for (var i = 1; i < list.length - 1; i++) {
      var it = list[i];
      var cur = axis === 'h' ? it.bb.x + it.bb.w / 2 : it.bb.y + it.bb.h / 2;
      var target = start + step * i;
      if (axis === 'h') it.L.x += target - cur;
      else it.L.y += target - cur;
    }
    M.endEdit();
    R.invalidate();
    refreshLayers();
    refreshThumbs();
    _.refreshProps();
    R.paint();
    autosave();
    toast(axis === 'h' ? '已水平等距分布' : '已垂直等距分布');
  }

  function deleteLayer(id) {
    var slot = M.slot();
    if (!slot) return;
    for (var li = 0; li < slot.layers.length; li++) {
      if (slot.layers[li].id === id && slot.layers[li].locked) {
        toast('图层已锁定，请先解锁再删除', 'err');
        return;
      }
    }
    M.beginEdit();
    for (var i = 0; i < slot.layers.length; i++) {
      if (slot.layers[i].id === id) {
        slot.layers.splice(i, 1);
        break;
      }
    }
    var remain = (M.state.selectedLayerIds || []).filter(function (x) { return x !== id; });
    M.state.selectedLayerIds = remain;
    if (M.state.activeLayerId === id) {
      M.state.activeLayerId = remain.length ? remain[remain.length - 1] : null;
    }
    M.endEdit();
    refreshLayers();
    _.refreshProps();
    refreshThumbs();
    R.paint();
    autosave();
  }

  /* 删除当前选中的所有图层（锁定图层会跳过并提示） */
  function deleteSelectedLayers() {
    var slot = M.slot();
    if (!slot) return;
    var ids = (M.state.selectedLayerIds || []).slice();
    if (!ids.length && M.state.activeLayerId) ids = [M.state.activeLayerId];
    if (!ids.length) return;
    var remove = [];
    var lockedCount = 0;
    for (var i = 0; i < slot.layers.length; i++) {
      var L = slot.layers[i];
      if (ids.indexOf(L.id) < 0) continue;
      if (L.locked) { lockedCount += 1; continue; }
      remove.push(L.id);
    }
    if (!remove.length) {
      toast('图层已锁定，请先解锁再删除', 'err');
      return;
    }
    M.beginEdit();
    slot.layers = slot.layers.filter(function (layer) {
      return remove.indexOf(layer.id) < 0;
    });
    var remain = ids.filter(function (id) { return remove.indexOf(id) < 0; });
    M.state.selectedLayerIds = remain;
    if (remain.indexOf(M.state.activeLayerId) < 0) {
      M.state.activeLayerId = remain.length ? remain[remain.length - 1] : null;
    }
    M.endEdit();
    refreshLayers();
    _.refreshProps();
    refreshThumbs();
    R.paint();
    autosave();
    if (lockedCount > 0) {
      toast('已删除 ' + remove.length + ' 个图层，跳过 ' + lockedCount + ' 个锁定图层');
    }
  }

  /* 把选中的多张图片图层按当前显示效果合并为一张图片图层（可撤销） */
  function mergeSelectedImages() {
    var slot = M.slot();
    if (!slot) return;
    var selected = M.selectedLayers();
    if (selected.length < 2) return;
    var images = [];
    for (var i = 0; i < selected.length; i++) {
      if (selected[i].type === 'image') images.push(selected[i]);
    }
    if (images.length !== selected.length) {
      toast('只能合并图片图层', 'err');
      return;
    }
    for (var k = 0; k < images.length; k++) {
      if (images[k].locked) {
        toast('所选图层包含锁定图层，请先解锁再合并', 'err');
        return;
      }
    }
    var hasVisible = false;
    for (var v = 0; v < images.length; v++) {
      if (images[v].visible) { hasVisible = true; break; }
    }
    if (!hasVisible) {
      toast('所选图片图层均已隐藏，无法合并', 'err');
      return;
    }
    var ids = images.map(function (l) { return l.id; });
    var flat = R.flattenImageLayers(images, M.canvasDoc(slot, M.doc()));
    if (!flat) {
      toast('所选图片图层没有可合并的内容', 'err');
      return;
    }
    var hasSame = false;
    for (var n = 0; n < slot.layers.length; n++) {
      if (slot.layers[n].name === '合并图片') { hasSame = true; break; }
    }
    var mergedName = hasSame ? M.nextLayerName(slot, '合并图片') : '合并图片';
    var dataUrl = flat.canvas.toDataURL('image/png');
    var targetSlotId = slot.id;
    M.addImageFromSrc(dataUrl, mergedName).then(function (rec) {
      var slotNow = M.slot();
      if (!slotNow || slotNow.id !== targetSlotId) return;
      var curIds = ids.filter(function (id) {
        return slotNow.layers.some(function (l) { return l.id === id; });
      });
      if (curIds.length < 2) return;
      var topIdx = -1;
      for (var a = 0; a < slotNow.layers.length; a++) {
        if (curIds.indexOf(slotNow.layers[a].id) >= 0) topIdx = a;
      }
      var insertAt = 0;
      for (var b = 0; b < topIdx; b++) {
        if (curIds.indexOf(slotNow.layers[b].id) < 0) insertAt++;
      }
      M.beginEdit();
      var kept = [];
      for (var c = 0; c < slotNow.layers.length; c++) {
        if (curIds.indexOf(slotNow.layers[c].id) < 0) kept.push(slotNow.layers[c]);
      }
      var docNow = M.canvasDoc(slotNow, M.doc());
      var merged = M.makeImageLayer(rec, docNow);
      merged.name = mergedName;
      merged.x = flat.x + flat.w / 2;
      merged.y = flat.y + flat.h / 2;
      merged.sx = 1;
      merged.sy = 1;
      kept.splice(Math.min(insertAt, kept.length), 0, merged);
      slotNow.layers = kept;
      M.endEdit();
      R.invalidate();
      focusLayer(merged.id);
      refreshLayers();
      refreshThumbs();
      _.refreshProps();
      R.paint();
      autosave();
      toast('已合并 ' + images.length + ' 张图片图层');
    }).catch(function () {
      toast('合并图片失败', 'err');
    });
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
        _.refreshProps();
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

    var unit = '';
    if (opt.format) {
      var s0 = String(opt.format(0));
      var m0 = s0.match(/[-+]?[0-9]*\.?[0-9]+/);
      unit = m0 ? s0.replace(m0[0], '') : '';
    }
    var out = document.createElement('input');
    out.type = 'number';
    out.className = 'fvalue fnum';
    out.min = opt.min;
    out.max = opt.max;
    out.step = opt.step === undefined ? 1 : opt.step;
    out.value = Math.round(parseFloat(opt.value));

    input.addEventListener('input', function () {
      var v = parseFloat(input.value);
      M.beginEdit();
      opt.onInput(v);
      out.value = Math.round(v);
      schedulePaint();
    });
    input.addEventListener('change', function () {
      commit();
      if (opt.onDone) opt.onDone();
    });

    function applyTyped() {
      var v = parseFloat(out.value);
      if (isNaN(v)) { out.value = Math.round(parseFloat(input.value)); return; }
      v = Math.max(parseFloat(opt.min), Math.min(parseFloat(opt.max), Math.round(v)));
      out.value = v;
      input.value = v;
      M.beginEdit();
      opt.onInput(v);
      commit();
      schedulePaint();
      if (opt.onDone) opt.onDone();
    }
    out.addEventListener('change', applyTyped);
    out.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { applyTyped(); out.blur(); }
    });

    wrap.appendChild(input);
    wrap.appendChild(out);
    if (unit) wrap.appendChild(h('span', 'funit', unit));
    row.appendChild(wrap);
    syncers.push(function () {
      if (document.activeElement === input || document.activeElement === out) return;
      if (opt.get) input.value = opt.get();
      out.value = Math.round(parseFloat(input.value));
    });
    return row;
  }

  /* ---------- 视图缩放 ---------- */
  function fitView() {
    var doc = M.activeCanvas();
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
    R.hideSelection = false;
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
    var slot = M.slot();
    var doc = M.canvasDoc(slot, M.doc());
    var scale = M.state.view.scale;

    if (maskBrush.mode) {
      var mbL = M.layer();
      if (!mbL || mbL.type !== 'image' || !mbL.mask || mbL.mask.preset === 'none') {
        toast('请先选中已启用蒙版预设的图片图层', 'err');
        maskBrush.mode = null;
        _.refreshProps();
        return;
      }
      M.beginEdit(maskBrush.mode === 'keep' ? '蒙版恢复补刷' : '蒙版擦除补刷');
      _.applyMaskBrushAt(mbL, p, maskBrush.mode);
      drag = { kind: 'maskBrush', L: mbL };
      capture(els.view, e.pointerId);
      R.invalidate();
      R.paint();
      e.preventDefault();
      return;
    }

    if (M.state.tool === 'gradient' && !e.altKey) {
      M.beginEdit();
      var g = M.makeGradientLayer(doc, {
        x1: p.x, y1: p.y, x2: p.x, y2: p.y,
        c1: { hex: '#000000', a: 1 },
        c2: { hex: '#000000', a: 0 }
      });
      g.name = M.nextLayerName(slot, '渐变');
      slot.layers.push(g);
      focusLayer(g.id);
      drag = { kind: 'gradNew', L: g };
      capture(els.view, e.pointerId);
      refreshLayers();
      _.refreshProps();
      return;
    }

    var selectedNow = M.selectedLayers();
    if (selectedNow.length > 1) {
      var gh = R.hitGroupHandle(selectedNow, scale, p, 9);
      if (gh) {
        capture(els.view, e.pointerId);
        if (gh === 'rot') startGroupRotate(selectedNow, p);
        else startGroupScale(selectedNow, gh, p);
        return;
      }
    }

    var L = M.layer();
    if (L && selectedNow.length <= 1) {
      var hk = R.hitHandle(L, scale, p, 9);
      if (hk) {
        capture(els.view, e.pointerId);
        if (L.type === 'image' || L.type === 'text') {
          if (hk === 'rot') startRotate(L, p);
          else startScale(L, hk, p);
        } else if (L.type === 'border' || L.type === 'backdrop') {
          startScale(L, hk, p);
        } else if (L.type === 'line') {
          M.beginEdit();
          drag = {
            kind: 'lineResize',
            L: L,
            key: hk,
            anchorX: hk === 'w' ? L.x + L.w / 2 : L.x - L.w / 2
          };
        } else if (L.type === 'gradient') {
          M.beginEdit();
          drag = { kind: 'gradHandle', L: L, key: hk };
        }
        return;
      }
    }

    var hit = R.hitLayer(slot, p);
    if (hit) {
      // 画布上按住 Ctrl（⌘）增减选择、按住 Shift 从锚点连选
      if (e.ctrlKey || e.metaKey) {
        toggleLayerSelection(hit.id);
        return;
      }
      if (e.shiftKey) {
        rangeSelectLayer(hit.id);
        return;
      }
      var inMulti = false;
      for (var hi = 0; hi < selectedNow.length; hi++) {
        if (selectedNow[hi].id === hit.id) inMulti = true;
      }
      if (selectedNow.length > 1 && inMulti) {
        startGroupMove(selectedNow, p);
      } else {
        if (hit.id !== M.state.activeLayerId || selectedNow.length > 1) selectLayer(hit.id);
        M.beginEdit();
        drag = { kind: 'move', L: hit, p0: p, x0: hit.x, y0: hit.y };
      }
      capture(els.view, e.pointerId);
      return;
    }

    if ((M.state.selectedLayerIds && M.state.selectedLayerIds.length) || M.state.activeLayerId) {
      focusLayer(null);
      refreshLayers();
      _.refreshProps();
      R.paint();
    }
  }

  /* 吸附参考线集合：画布四边 / 中线 + 其他图片图层边缘（exclude 可为单个图层或图层数组） */
  function snapTargets(doc, exclude) {
    var vT = [0, doc.w / 2, doc.w];
    var hT = [0, doc.h / 2, doc.h];
    var ex = Array.isArray(exclude) ? exclude : (exclude ? [exclude] : []);
    var slot = M.slot();
    if (slot) {
      for (var i = 0; i < slot.layers.length; i++) {
        var o = slot.layers[i];
        if (ex.indexOf(o) >= 0 || !o.visible || (o.type !== 'image' && o.type !== 'border' && o.type !== 'backdrop' && o.type !== 'text')) continue;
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

  /* 多选整体拖动时的贴边吸附：用整组包围框对齐画布 / 其他图层 */
  function snapGroupMove(drag, dx, dy, axis) {
    var bb = drag.bbox;
    if (!bb) {
      M.state.snap = null;
      return { dx: dx, dy: dy };
    }
    var tol = 7 / (M.state.view.scale || 1);
    var tg = snapTargets(M.activeCanvas(), drag.members);
    var vHit = null;
    var hHit = null;
    var i;
    var j;
    var d;
    if (axis !== 'y') {
      var cx = [bb.x + dx, bb.x + bb.w / 2 + dx, bb.x + bb.w + dx];
      for (i = 0; i < cx.length; i++) {
        for (j = 0; j < tg.v.length; j++) {
          d = tg.v[j] - cx[i];
          if (Math.abs(d) <= tol && (!vHit || Math.abs(d) < Math.abs(vHit.d))) vHit = { d: d, line: tg.v[j] };
        }
      }
      if (vHit) dx += vHit.d;
    }
    if (axis !== 'x') {
      var cy = [bb.y + dy, bb.y + bb.h / 2 + dy, bb.y + bb.h + dy];
      for (i = 0; i < cy.length; i++) {
        for (j = 0; j < tg.h.length; j++) {
          d = tg.h[j] - cy[i];
          if (Math.abs(d) <= tol && (!hHit || Math.abs(d) < Math.abs(hHit.d))) hHit = { d: d, line: tg.h[j] };
        }
      }
      if (hHit) dy += hHit.d;
    }
    M.state.snap = vHit || hHit
      ? { v: vHit ? [vHit.line] : [], h: hHit ? [hHit.line] : [] }
      : null;
    return { dx: dx, dy: dy };
  }

  /* 多选整体缩放时的贴边吸附：让正在拖动的外框边对齐参考线 */
  function snapGroupScale(drag, newW, newH, proportional, md) {
    var tg = snapTargets(M.activeCanvas(), drag.members);
    var tol = 7 / (M.state.view.scale || 1);
    var bestX = null;
    var bestY = null;
    var d;
    var i;
    if (md.x !== 0) {
      var edgeX = drag.anchor.x + md.x * newW;
      for (i = 0; i < tg.v.length; i++) {
        d = tg.v[i] - edgeX;
        if (Math.abs(d) <= tol && (!bestX || Math.abs(d) < Math.abs(bestX.d))) bestX = { d: d, line: tg.v[i] };
      }
    }
    if (md.y !== 0) {
      var edgeY = drag.anchor.y + md.y * newH;
      for (i = 0; i < tg.h.length; i++) {
        d = tg.h[i] - edgeY;
        if (Math.abs(d) <= tol && (!bestY || Math.abs(d) < Math.abs(bestY.d))) bestY = { d: d, line: tg.h[i] };
      }
    }
    var snappedX = null;
    var snappedY = null;
    if (proportional) {
      if (bestX && (!bestY || Math.abs(bestX.d) <= Math.abs(bestY.d))) {
        newW = Math.max(8, Math.abs(bestX.line - drag.anchor.x));
        newH = drag.bbox.h * (newW / drag.bbox.w);
        snappedX = bestX.line;
      } else if (bestY) {
        newH = Math.max(8, Math.abs(bestY.line - drag.anchor.y));
        newW = drag.bbox.w * (newH / drag.bbox.h);
        snappedY = bestY.line;
      }
    } else {
      if (bestX) {
        newW = Math.max(8, Math.abs(bestX.line - drag.anchor.x));
        snappedX = bestX.line;
      }
      if (bestY) {
        newH = Math.max(8, Math.abs(bestY.line - drag.anchor.y));
        snappedY = bestY.line;
      }
    }
    M.state.snap = snappedX !== null || snappedY !== null
      ? { v: snappedX !== null ? [snappedX] : [], h: snappedY !== null ? [snappedY] : [] }
      : null;
    return { w: newW, h: newH };
  }

  function startScale(L, key, p) {
    var d = DIR[key];
    var w0;
    var h0;
    var rad;
    var recW;
    var recH;
    var size0 = 0;
    var strokeW0 = 0;
    if (L.type === 'border' || L.type === 'backdrop') {
      w0 = Math.max(4, Number(L.w) || 0);
      h0 = Math.max(4, Number(L.h) || 0);
      rad = 0;
      recW = 1;
      recH = 1;
    } else if (L.type === 'text') {
      var tmS = R.textMetrics(L);
      w0 = tmS.w;
      h0 = tmS.h;
      rad = ((L.rot || 0) * Math.PI) / 180;
      recW = tmS.w;
      recH = tmS.h;
      size0 = Math.max(6, Number(L.size) || 40);
      strokeW0 = Math.max(0, Number(L.strokeW) || 0);
    } else {
      var rec = M.imgOf(L.srcId);
      if (!rec) return;
      w0 = rec.w * L.sx;
      h0 = rec.h * L.sy;
      rad = ((L.rot || 0) * Math.PI) / 180;
      recW = rec.w;
      recH = rec.h;
    }
    var ax = (-d.x * w0) / 2;
    var ay = (-d.y * h0) / 2;
    var anchor = {
      x: L.x + ax * Math.cos(rad) - ay * Math.sin(rad),
      y: L.y + ax * Math.sin(rad) + ay * Math.cos(rad)
    };
    M.beginEdit();
    drag = {
      kind: 'scale', L: L, dir: d, anchor: anchor,
      w0: w0, h0: h0, rot: rad, recW: recW, recH: recH, size0: size0, strokeW0: strokeW0
    };
  }

  // 缩放结果写回图层：图片改 sx/sy，边框改自身的 w/h，文字改字号
  function applyDragSize(d, newW, newH) {
    if (d.L.type === 'border' || d.L.type === 'backdrop') {
      d.L.w = Math.max(8, newW);
      d.L.h = Math.max(8, newH);
    } else if (d.L.type === 'text') {
      var txtRatio = newH / d.h0;
      d.L.size = Math.max(6, d.size0 * txtRatio);
      if (d.strokeW0 > 0) d.L.strokeW = Math.max(0.5, d.strokeW0 * txtRatio);
    } else {
      d.L.sx = newW / d.recW;
      d.L.sy = newH / d.recH;
    }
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

  /* ---------- 多选整体变换 ---------- */
  function startGroupMove(layers, p) {
    var items = [];
    for (var i = 0; i < layers.length; i++) {
      var L = layers[i];
      if (!L.visible || L.locked) continue;
      if (L.type === 'gradient') {
        items.push({ L: L, kind: 'grad', x0: L.x1, y0: L.y1, x20: L.x2, y20: L.y2 });
      } else if (L.type === 'solid') {
        continue;
      } else {
        items.push({ L: L, kind: 'xy', x0: L.x, y0: L.y });
      }
    }
    if (!items.length) return;
    M.beginEdit();
    drag = {
      kind: 'multiMove',
      items: items,
      p0: p,
      members: layers.slice(),
      bbox: R.groupBounds(layers)
    };
  }

  function startGroupScale(layers, key, p) {
    var bb = R.groupBounds(layers);
    if (!bb) return;
    var d = DIR[key];
    if (!d) return;
    var anchor = {
      x: d.x === 0 ? bb.x + bb.w / 2 : (d.x > 0 ? bb.x : bb.x + bb.w),
      y: d.y === 0 ? bb.y + bb.h / 2 : (d.y > 0 ? bb.y : bb.y + bb.h)
    };
    var items = [];
    for (var i = 0; i < layers.length; i++) {
      var L = layers[i];
      if (!L.visible || L.locked) continue;
      if (L.type === 'image') {
        items.push({ L: L, kind: 'image', x0: L.x, y0: L.y, sx0: L.sx, sy0: L.sy });
      } else if (L.type === 'border' || L.type === 'backdrop') {
        items.push({ L: L, kind: 'rect', x0: L.x, y0: L.y, w0: Math.max(4, Number(L.w) || 0), h0: Math.max(4, Number(L.h) || 0) });
      } else if (L.type === 'line') {
        items.push({ L: L, kind: 'line', x0: L.x, y0: L.y, w0: Math.max(4, Number(L.w) || 0) });
      } else if (L.type === 'text') {
        items.push({
          L: L, kind: 'text', x0: L.x, y0: L.y,
          size0: Math.max(6, Number(L.size) || 40),
          strokeW0: Math.max(0, Number(L.strokeW) || 0)
        });
      }
    }
    if (!items.length) return;
    M.beginEdit();
    drag = { kind: 'multiScale', items: items, dir: d, anchor: anchor, bbox: bb, members: layers.slice() };
  }

  function startGroupRotate(layers, p) {
    var bb = R.groupBounds(layers);
    if (!bb) return;
    var center = { x: bb.x + bb.w / 2, y: bb.y + bb.h / 2 };
    var items = [];
    for (var i = 0; i < layers.length; i++) {
      var L = layers[i];
      if (!L.visible || L.locked || (L.type !== 'image' && L.type !== 'text')) continue;
      items.push({ L: L, x0: L.x, y0: L.y, rot0: L.rot || 0 });
    }
    if (!items.length) return;
    M.beginEdit();
    drag = {
      kind: 'multiRotate',
      items: items,
      center: center,
      a0: Math.atan2(p.y - center.y, p.x - center.x)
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
    var selected = M.selectedLayers();
    if (selected.length > 1) {
      var gh = R.hitGroupHandle(selected, M.state.view.scale, p, 9);
      if (gh === 'rot') {
        view.style.cursor = 'grab';
        return;
      }
      if (gh && DIR[gh]) {
        view.style.cursor = DIR_CURSOR[Math.round(HANDLE_DEG[gh] / 45) % 4];
        return;
      }
    }
    var L = M.layer();
    var slot = M.slot();
    if (L && selected.length <= 1) {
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
    if (drag.kind !== 'move' && drag.kind !== 'scale' && drag.kind !== 'multiMove' && drag.kind !== 'multiScale') M.state.snap = null;

    if (drag.kind === 'maskBrush') {
      if (_.applyMaskBrushAt(L, p, maskBrush.mode)) {
        R.invalidate();
        R.paint();
      }
      return;
    }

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
      applySnap(L, M.activeCanvas(), lockY ? 'x' : lockX ? 'y' : 'both');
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
      // 边框 / 衬底用自己的宽高比锁，图片沿用「缩放」里的全局锁
      var lockDrag = L.type === 'border' ? (L.lockRatio !== false)
        : L.type === 'backdrop' ? !!L.lockRatio
        : _.aspectLock;
      var proportional = L.type === 'text' ? true : (lockDrag ? !e.shiftKey : e.shiftKey);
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
      applyDragSize(drag, newW, newH);
      var ox = (drag.dir.x * newW) / 2;
      var oy = (drag.dir.y * newH) / 2;
      L.x = drag.anchor.x + ox * cos - oy * sin;
      L.y = drag.anchor.y + ox * sin + oy * cos;

      // 缩放时的贴边吸附：让正在拖动的那条边对齐参考线（仅未旋转图层）
      M.state.snap = null;
      if (!drag.rot) {
        var docS = M.activeCanvas();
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
          applyDragSize(drag, newW, newH);
          ox = (drag.dir.x * newW) / 2;
          oy = (drag.dir.y * newH) / 2;
          L.x = drag.anchor.x + ox * cos - oy * sin;
          L.y = drag.anchor.y + ox * sin + oy * cos;
        }
      }
    } else if (drag.kind === 'lineResize') {
      var pxL = p.x;
      var tgL = snapTargets(M.activeCanvas(), L);
      var tolL = 7 / (M.state.view.scale || 1);
      var bestL = null;
      for (var sl = 0; sl < tgL.v.length; sl++) {
        var dlL = tgL.v[sl] - pxL;
        if (Math.abs(dlL) <= tolL && (!bestL || Math.abs(dlL) < Math.abs(bestL.d))) {
          bestL = { line: tgL.v[sl], d: dlL };
        }
      }
      if (bestL) {
        pxL = bestL.line;
        M.state.snap = { v: [bestL.line], h: [] };
      } else {
        M.state.snap = null;
      }
      L.w = Math.max(8, Math.abs(pxL - drag.anchorX));
      L.x = (drag.anchorX + pxL) / 2;
    } else if (drag.kind === 'rotate') {
      var a = Math.atan2(p.y - drag.center.y, p.x - drag.center.x);
      var deg = drag.rot0 + ((a - drag.a0) * 180) / Math.PI;
      if (e.shiftKey) deg = Math.round(deg / 15) * 15;
      while (deg > 180) deg -= 360;
      while (deg < -180) deg += 360;
      L.rot = deg;
    } else if (drag.kind === 'multiMove') {
      var dxM = p.x - drag.p0.x;
      var dyM = p.y - drag.p0.y;
      var axisM = 'both';
      if (e.shiftKey) {
        if (Math.abs(dxM) > Math.abs(dyM)) {
          dyM = 0;
          axisM = 'x';
        } else {
          dxM = 0;
          axisM = 'y';
        }
      }
      var snapM = snapGroupMove(drag, dxM, dyM, axisM);
      dxM = snapM.dx;
      dyM = snapM.dy;
      for (var mmi = 0; mmi < drag.items.length; mmi++) {
        var mIt = drag.items[mmi];
        if (mIt.kind === 'grad') {
          mIt.L.x1 = mIt.x0 + dxM;
          mIt.L.y1 = mIt.y0 + dyM;
          mIt.L.x2 = mIt.x20 + dxM;
          mIt.L.y2 = mIt.y20 + dyM;
        } else {
          mIt.L.x = mIt.x0 + dxM;
          mIt.L.y = mIt.y0 + dyM;
        }
      }
    } else if (drag.kind === 'multiScale') {
      var md = drag.dir;
      var mb0 = drag.bbox;
      var mNewW = md.x !== 0 ? Math.max(8, Math.abs(p.x - drag.anchor.x)) : mb0.w;
      var mNewH = md.y !== 0 ? Math.max(8, Math.abs(p.y - drag.anchor.y)) : mb0.h;
      var proportionalM = !e.shiftKey;
      if (proportionalM) {
        if (md.x !== 0 && md.y !== 0) {
          var km = Math.max(mNewW / mb0.w, mNewH / mb0.h);
          mNewW = mb0.w * km;
          mNewH = mb0.h * km;
        } else if (md.x !== 0) {
          mNewH = mb0.h * (mNewW / mb0.w);
        } else if (md.y !== 0) {
          mNewW = mb0.w * (mNewH / mb0.h);
        }
      }
      var snapMS = snapGroupScale(drag, mNewW, mNewH, proportionalM, md);
      mNewW = snapMS.w;
      mNewH = snapMS.h;
      var kxM = mNewW / mb0.w;
      var kyM = mNewH / mb0.h;
      for (var msi = 0; msi < drag.items.length; msi++) {
        var sIt = drag.items[msi];
        var sL = sIt.L;
        sL.x = drag.anchor.x + (sIt.x0 - drag.anchor.x) * kxM;
        sL.y = drag.anchor.y + (sIt.y0 - drag.anchor.y) * kyM;
        if (sIt.kind === 'image') {
          sL.sx = sIt.sx0 * kxM;
          sL.sy = sIt.sy0 * kyM;
        } else if (sIt.kind === 'rect') {
          sL.w = Math.max(4, sIt.w0 * kxM);
          sL.h = Math.max(4, sIt.h0 * kyM);
        } else if (sIt.kind === 'line') {
          sL.w = Math.max(4, sIt.w0 * kxM);
        } else if (sIt.kind === 'text') {
          var sRatio = Math.sqrt(kxM * kyM);
          sL.size = Math.max(6, sIt.size0 * sRatio);
          if (sIt.strokeW0 > 0) sL.strokeW = Math.max(0.5, sIt.strokeW0 * sRatio);
        }
      }
    } else if (drag.kind === 'multiRotate') {
      var ma = Math.atan2(p.y - drag.center.y, p.x - drag.center.x);
      var mdeg = ((ma - drag.a0) * 180) / Math.PI;
      if (e.shiftKey) mdeg = Math.round(mdeg / 15) * 15;
      var mrad = (mdeg * Math.PI) / 180;
      var mcos = Math.cos(mrad);
      var msin = Math.sin(mrad);
      for (var mri = 0; mri < drag.items.length; mri++) {
        var rIt = drag.items[mri];
        var rdx = rIt.x0 - drag.center.x;
        var rdy = rIt.y0 - drag.center.y;
        rIt.L.x = drag.center.x + rdx * mcos - rdy * msin;
        rIt.L.y = drag.center.y + rdx * msin + rdy * mcos;
        var rdeg = rIt.rot0 + mdeg;
        while (rdeg > 180) rdeg -= 360;
        while (rdeg < -180) rdeg += 360;
        rIt.L.rot = rdeg;
      }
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
        var cfg = M.defaultGradientConfig(M.activeCanvas());
        L.x1 = cfg.x1;
        L.y1 = cfg.y1;
        L.x2 = cfg.x2;
        L.y2 = cfg.y2;
      }
    }
    drag = null;
    M.state.snap = null;
    if (kind === 'maskBrush') R.invalidate();
    if (kind !== 'pan') {
      commit();
      refreshLayers();
      refreshThumbs();
      _.refreshProps();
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
        var layer = M.makeImageLayer(rec, M.canvasDoc(target, doc));
        target.layers.push(layer);
        lastLayer = layer.id;
        lastSlotId = target.id;
      });
    });

    chain.then(function () {
      M.endEdit();
      R.invalidate();
      if (lastSlotId) M.state.activeSlotId = lastSlotId;
      focusLayer(lastLayer);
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
      var cv = R.composeExport(slot, doc);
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
  function normalizeProjectName(raw) {
    var s = String(raw === undefined || raw === null ? '' : raw).replace(/[\r\n\t]+/g, ' ').trim();
    if (s.length > 40) s = s.slice(0, 40);
    return s || DEFAULT_PROJECT_NAME;
  }

  function isDefaultProjectName(name) {
    return name === DEFAULT_PROJECT_NAME;
  }

  function refreshProjectName() {
    if (els.projectName) {
      els.projectName.textContent = projectName;
      els.projectName.title = '双击重命名';
    }
    document.title = isDefaultProjectName(projectName)
      ? DEFAULT_DOC_TITLE
      : projectName + ' — SNH Backdrop Studio';
  }

  function setProjectName(raw) {
    var next = normalizeProjectName(raw);
    var changed = next !== projectName;
    projectName = next;
    refreshProjectName();
    if (changed) {
      flushAutosave();
      toast('工程已重命名为「' + projectName + '」');
    }
    return changed;
  }

  function beginProjectNameEdit() {
    if (projectNameInput || !els.projectName) return;
    var host = els.projectName;
    var input = document.createElement('input');
    input.type = 'text';
    input.className = 'project-name-input';
    input.maxLength = 40;
    input.value = projectName;
    host.classList.add('editing');
    host.textContent = '';
    host.appendChild(input);
    projectNameInput = input;
    input.focus();
    input.select();

    var finished = false;
    function finish(save) {
      if (finished) return;
      finished = true;
      var val = input.value;
      projectNameInput = null;
      host.classList.remove('editing');
      if (save) {
        setProjectName(val);
      } else {
        refreshProjectName();
      }
    }
    input.addEventListener('keydown', function (e) {
      e.stopPropagation();
      if (e.key === 'Enter') {
        e.preventDefault();
        finish(true);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        finish(false);
      }
    });
    input.addEventListener('blur', function () { finish(true); });
    input.addEventListener('mousedown', function (e) { e.stopPropagation(); });
    input.addEventListener('dblclick', function (e) { e.stopPropagation(); });
  }

  function collectProject() {
    // 只写入当前工程实际引用到的图片（图层 srcId / 成就图标），避免撤销历史或合并后残留的旧图片撑大工程与自动暂存
    var usedImg = {};
    Object.keys(M.state.docs || {}).forEach(function (tid) {
      var d = M.state.docs[tid];
      if (!d || !d.slots) return;
      d.slots.forEach(function (slot) {
        (slot.layers || []).forEach(function (L) {
          if (L && L.type === 'image' && L.srcId) usedImg[L.srcId] = true;
          // 自定义素材边框引用的图片也属于工程实际使用素材
          if (L && L.type === 'deco' && L.custom && L.custom.roles) {
            Object.keys(L.custom.roles).forEach(function (rk) {
              var rr = L.custom.roles[rk];
              if (rr && rr.imgId) usedImg[rr.imgId] = true;
            });
          }
        });
      });
    });
    var achText = '';
    try { achText = JSON.stringify(M.state.achievements || {}); } catch (e) { achText = ''; }
    var images = {};
    Object.keys(M.state.images).forEach(function (id) {
      var rec = M.state.images[id];
      if (!rec || !rec.src) return;
      if (!usedImg[id] && achText.indexOf(id) < 0) return;
      images[id] = { src: rec.src, name: rec.name };
    });
    return {
      app: 'SNH Backdrop Studio',
      version: 1,
      name: projectName,
      templateId: M.state.templateId,
      activeSlotId: M.state.activeSlotId || '',
      activeLayerId: M.state.activeLayerId || '',
      selectedLayerIds: (M.state.selectedLayerIds || []).slice(),
      docs: M.state.docs,
      images: images,
      achievements: M.state.achievements,
      themepack: (SNH.themepack && SNH.themepack.getSaved) ? SNH.themepack.getSaved() : {},
      noticeOpts: {
        withText: _.noticeOpts.withText !== false,
        scale44: _.noticeOpts.scale44 !== false,
        edge: _.noticeOpts.edge !== false
      },
      view: {
        guides: !!M.state.view.guides,
        preview: !!M.state.view.preview,
        tool: M.state.tool === 'gradient' ? 'gradient' : 'move'
      }
    };
  }

  function saveProject() {
    var name = safeName(projectName) + '.json';
    var blob = new Blob([JSON.stringify(collectProject())], { type: 'application/json' });
    downloadBlob(blob, name);
    toast('工程已保存为 ' + name);
  }

  function applyProject(data, quiet) {
    projectName = normalizeProjectName(data && data.name);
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
      M.normalizeAllDocs();
      M.state.achievements = M.normalizeAchievements(data.achievements);
      if (SNH.themepack && SNH.themepack.setSaved) SNH.themepack.setSaved(data.themepack);
      var savedView = (data.view && typeof data.view === 'object') ? data.view : {};
      M.state.view.guides = typeof savedView.guides === 'boolean' ? savedView.guides : true;
      M.state.view.preview = typeof savedView.preview === 'boolean' ? savedView.preview : false;
      if (data.noticeOpts && typeof data.noticeOpts === 'object') {
        _.noticeOpts.withText = data.noticeOpts.withText !== false;
        _.noticeOpts.scale44 = data.noticeOpts.scale44 !== false;
        _.noticeOpts.edge = data.noticeOpts.edge !== false;
      } else {
        _.noticeOpts.withText = true;
        _.noticeOpts.scale44 = true;
        _.noticeOpts.edge = true;
      }
      M.state.templateId = data.templateId || 'achievement';
      M.ensureDoc(M.state.templateId);
      M.state.activeSlotId = null;
      if (typeof data.activeSlotId === 'string' && data.activeSlotId) {
        var tdocA = M.doc();
        for (var asi = 0; asi < tdocA.slots.length; asi++) {
          if (tdocA.slots[asi].id === data.activeSlotId) {
            M.state.activeSlotId = data.activeSlotId;
            break;
          }
        }
      }
      focusLayer(null);
      if (typeof data.activeLayerId === 'string' && data.activeLayerId) focusLayer(data.activeLayerId);
      if (Array.isArray(data.selectedLayerIds) && data.selectedLayerIds.length) {
        M.state.selectedLayerIds = data.selectedLayerIds.slice();
        if (!data.activeLayerId) M.state.activeLayerId = data.selectedLayerIds[data.selectedLayerIds.length - 1];
      }
      M.repairSelection();
      M.resetHistory();
      R.invalidate();
      setTool(savedView.tool === 'gradient' ? 'gradient' : 'move', true);
      fitView();
      refreshAll();
      refreshProjectName();
      autosave();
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

  /* ---------- 自动暂存：localStorage（小工程）+ IndexedDB（完整工程，避免大图丢失） ---------- */
  function openAutosaveDb() {
    return new Promise(function (resolve, reject) {
      if (!window.indexedDB) { reject(new Error('IndexedDB 不可用')); return; }
      var rq;
      try { rq = window.indexedDB.open(IDB_NAME, 1); } catch (e) { reject(e); return; }
      rq.onupgradeneeded = function () {
        var db = rq.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) db.createObjectStore(IDB_STORE);
      };
      rq.onsuccess = function () { resolve(rq.result); };
      rq.onerror = function () { reject(rq.error || new Error('IndexedDB 打开失败')); };
    });
  }

  function idbAutosavePut(json) {
    openAutosaveDb().then(function (db) {
      return new Promise(function (resolve) {
        var tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put(json, IDB_KEY);
        tx.oncomplete = function () { db.close(); resolve(true); };
        tx.onerror = function () { db.close(); resolve(false); };
        tx.onabort = function () { db.close(); resolve(false); };
      });
    }).catch(function () { /* 忽略 IndexedDB 异常 */ });
  }

  function idbAutosaveGet() {
    return openAutosaveDb().then(function (db) {
      return new Promise(function (resolve) {
        var tx = db.transaction(IDB_STORE, 'readonly');
        var rq = tx.objectStore(IDB_STORE).get(IDB_KEY);
        rq.onsuccess = function () { db.close(); resolve(rq.result || null); };
        rq.onerror = function () { db.close(); resolve(null); };
      });
    }).catch(function () { return null; });
  }

  function idbAutosaveClear() {
    openAutosaveDb().then(function (db) {
      var tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(IDB_KEY);
      tx.oncomplete = function () { db.close(); };
      tx.onerror = function () { db.close(); };
    }).catch(function () {});
  }

  function saveAutosaveNow() {
    var data;
    try { data = collectProject(); } catch (e) { return; }
    data.savedAt = Date.now();
    var json;
    try { json = JSON.stringify(data); } catch (e) { return; }
    if (json.length <= LS_MAX_CHARS) {
      try { localStorage.setItem(LS_KEY, json); } catch (e) { /* 配额不足时依赖 IndexedDB */ }
    }
    idbAutosavePut(json);
  }

  function autosave() {
    clearTimeout(autosaveTimer);
    autosaveTimer = setTimeout(function () {
      autosaveTimer = 0;
      saveAutosaveNow();
    }, AUTOSAVE_DELAY);
  }

  function flushAutosave() {
    clearTimeout(autosaveTimer);
    autosaveTimer = 0;
    saveAutosaveNow();
  }

  function loadAutosaveData() {
    var lsData = null;
    try {
      var raw = localStorage.getItem(LS_KEY);
      if (raw) lsData = JSON.parse(raw);
    } catch (e) { lsData = null; }
    return idbAutosaveGet().then(function (idbJson) {
      var idbData = null;
      if (idbJson) {
        try { idbData = JSON.parse(idbJson); } catch (e) { idbData = null; }
      }
      if (lsData && idbData) {
        var tsLs = Number(lsData.savedAt) || 0;
        var tsIdb = Number(idbData.savedAt) || 0;
        return tsIdb > tsLs ? idbData : lsData;
      }
      return idbData || lsData || null;
    });
  }

  /* ---------- 事件绑定 ---------- */
  function cacheDom() {
    els.tabs = document.getElementById('tabs');
    els.projectName = document.getElementById('projectName');
    els.groupTag = document.getElementById('groupTag');
    els.slotList = document.getElementById('slotList');
    els.layerList = document.getElementById('layerList');
    els.props = document.getElementById('props');
    els.view = document.getElementById('view');
    els.stage = document.getElementById('stage');
    els.zoomLabel = document.getElementById('zoomLabel');
    els.chkGuides = document.getElementById('chkGuides');
    els.chkPreview = document.getElementById('chkPreview');
    els.toast = document.getElementById('toast');
    els.dropzone = document.getElementById('dropzone');
    els.fileImage = document.getElementById('fileImage');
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
    R.hideSelection = false;
    M.state.templateId = id;
    M.ensureDoc(id);
    M.state.activeSlotId = null;
    focusLayer(null);
    M.repairSelection();
    R.invalidate();
    fitView();
    refreshAll();
    autosave();
  }

  /* 重置工程：清空当前内容与自动暂存，恢复到初始状态 */
  function resetProject() {
    var ok = window.confirm('重置工程会清空当前所有图片与图层，并清除自动暂存，恢复到初始状态。\n已另存的工程文件不受影响。确定继续？');
    if (!ok) return;
    clearTimeout(autosaveTimer);
    autosaveTimer = 0;
    try { localStorage.removeItem(LS_KEY); } catch (e) { /* 忽略 */ }
    idbAutosaveClear();
    startFresh();
    toast('已重置到初始状态');
  }

  function renderHistoryModal() {
    var host = document.getElementById('historyList');
    if (!host) return;
    host.innerHTML = '';
    var list = M.historyList();
    if (!list.length) {
      host.appendChild(h('div', 'history-empty', '暂无历史快照，先进行一些编辑操作。'));
      return;
    }
    for (var i = list.length - 1; i >= 0; i--) {
      (function (entry) {
        var row = h('button', 'history-item' + (entry.current ? ' current' : ''));
        row.type = 'button';
        var name = h('span', 'hi-name', entry.current ? '● 当前状态' : ('快照 ' + (entry.index + 1) + ' · ' + entry.label));
        row.appendChild(name);
        if (!entry.current) {
          var d = new Date(entry.time || Date.now());
          var pad2 = function (n) { return n < 10 ? '0' + n : String(n); };
          row.appendChild(h('span', 'hi-time', pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds())));
          var back = h('span', 'hi-go', '回退');
          row.appendChild(back);
        }
        if (!entry.current) {
          row.title = '点击回退到这个版本（回退后仍可用重做 ↷ 恢复）';
          row.addEventListener('click', function () {
            if (M.restoreSnapshot(entry.index)) {
              R.invalidate();
              refreshAll();
              autosave();
              renderHistoryModal();
              toast('已回退到快照 ' + (entry.index + 1));
            }
          });
        } else {
          row.disabled = true;
        }
        host.appendChild(row);
      })(list[i]);
    }
  }

  function openHistory() {
    renderHistoryModal();
    var modal = document.getElementById('historyModal');
    if (modal) modal.hidden = false;
  }

  function closeHistory() {
    var modal = document.getElementById('historyModal');
    if (modal) modal.hidden = true;
  }

  function openAbout() {
    _.renderAbout();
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

    var cfCloseBtn = document.getElementById('cfClose');
    if (cfCloseBtn) cfCloseBtn.addEventListener('click', _.closeCustomFrameModal);
    var cfDoneBtn = document.getElementById('cfDone');
    if (cfDoneBtn) cfDoneBtn.addEventListener('click', _.closeCustomFrameModal);
    var cfMaskEl = document.getElementById('customFrameModal');
    if (cfMaskEl) cfMaskEl.addEventListener('click', function (e) {
      if (e.target === this) _.closeCustomFrameModal();
    });
    var cfExampleBtn = document.getElementById('cfExample');
    if (cfExampleBtn) cfExampleBtn.addEventListener('click', function () {
      if (!_.cfState.layer) return;
      _.cfLog('正在套用 BG3 示例边框素材…');
      _.cfApplyJsonText(JSON.stringify(_.CF_BG3_EXAMPLE));
    });
    var cfImportBtn = document.getElementById('cfImportBtn');
    var cfFileJson = document.getElementById('cfFileJson');
    if (cfImportBtn && cfFileJson) cfImportBtn.addEventListener('click', function () {
      if (!_.cfState.layer) return;
      cfFileJson.click();
    });
    if (cfFileJson) cfFileJson.addEventListener('change', function () {
      var f = cfFileJson.files && cfFileJson.files[0];
      cfFileJson.value = '';
      if (!f || !_.cfState.layer) return;
      var fr = new FileReader();
      fr.onload = function () {
        _.cfLog('正在载入配置：' + f.name);
        _.cfApplyJsonText(String(fr.result || ''));
      };
      fr.onerror = function () { _.cfLog('读取配置文件失败', 'err'); };
      fr.readAsText(f);
    });
    var cfExportBtn = document.getElementById('cfExportBtn');
    if (cfExportBtn) cfExportBtn.addEventListener('click', function () {
      if (!_.cfState.layer) return;
      var txt = JSON.stringify(_.cfBuildJsonConfig(_.cfState.layer), null, 2);
      var blob = new Blob([txt], { type: 'application/json' });
      var fname = '自定义素材边框配置.json';
      downloadBlob(blob, fname);
      _.cfLog('配置已导出：' + fname, 'ok');
    });
    var cfBgSel = document.getElementById('cfPreviewBg');
    if (cfBgSel) cfBgSel.addEventListener('change', function () {
      _.cfState.previewBg = cfBgSel.value || 'dark';
      _.cfUpdatePreview();
    });
    _.cfBindLinesControls();

    document.getElementById('btnAchConfig').addEventListener('click', _.openAchConfig);
    document.getElementById('achClose').addEventListener('click', _.closeAchConfig);
    document.getElementById('achModal').addEventListener('click', function (e) {
      if (e.target === this) _.closeAchConfig();
    });

    document.getElementById('opClose').addEventListener('click', _.closeOutpaint);
    document.getElementById('opCancel').addEventListener('click', _.closeOutpaint);
    document.getElementById('opApply').addEventListener('click', _.applyOutpaint);
    document.getElementById('outpaintModal').addEventListener('click', function (e) {
      if (e.target === this) _.closeOutpaint();
    });
    document.getElementById('btnResetProj').addEventListener('click', resetProject);
    document.getElementById('btnSaveProj').addEventListener('click', saveProject);
    if (els.projectName) {
      els.projectName.addEventListener('dblclick', function (e) {
        e.preventDefault();
        beginProjectNameEdit();
      });
    }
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
    document.getElementById('btnBatchRenameSlot').addEventListener('click', batchRenameSlots);
    document.getElementById('btnSyncGroup').addEventListener('click', _.syncGroup);
    document.getElementById('btnClearSlot').addEventListener('click', _.clearSlot);

    document.getElementById('btnAddImage').addEventListener('click', function () {
      els.fileImage.click();
    });
    document.getElementById('btnAddGradient').addEventListener('click', _.addGradientLayer);
    document.getElementById('btnAddSolid').addEventListener('click', _.addSolidLayer);
    document.getElementById('btnAddText').addEventListener('click', _.addTextLayer);
    document.getElementById('btnAddBorder').addEventListener('click', _.addBorderLayer);
    document.getElementById('btnAddLine').addEventListener('click', _.addLineLayer);
    document.getElementById('btnAddBackdrop').addEventListener('click', _.addBackdropLayer);
    var btnDeco = document.getElementById('btnAddDeco');
    if (btnDeco) btnDeco.addEventListener('click', _.addDecoLayer);
    var btnAtmos = document.getElementById('btnAddAtmos');
    if (btnAtmos) btnAtmos.addEventListener('click', _.addAtmosLayer);

    document.getElementById('btnAddNotice').addEventListener('click', _.openNoticePicker);
    document.getElementById('ntClose').addEventListener('click', _.closeNoticePicker);
    document.getElementById('ntDone').addEventListener('click', _.closeNoticePicker);
    document.getElementById('ntWithText').addEventListener('change', function () {
      _.noticeOpts.withText = this.checked;
      _.drawNoticeThumbs();
      autosave();
    });
    document.getElementById('ntScale44').addEventListener('change', function () {
      _.noticeOpts.scale44 = this.checked;
      autosave();
    });
    document.getElementById('ntEdge').addEventListener('change', function () {
      _.noticeOpts.edge = this.checked;
      _.drawNoticeThumbs();
      autosave();
    });
    document.getElementById('noticeModal').addEventListener('click', function (e) {
      if (e.target === this) _.closeNoticePicker();
    });

  }

  function setTool(t, quiet) {
    t = t === 'gradient' ? 'gradient' : 'move';
    var changed = M.state.tool !== t;
    M.state.tool = t;
    var tools = els.stage.querySelectorAll('.tool');
    for (var i = 0; i < tools.length; i++) {
      tools[i].classList.toggle('on', tools[i].dataset.tool === t);
    }
    els.view.style.cursor = '';
    els.view.classList.toggle('grad', t === 'gradient');
    if (changed && !quiet) autosave();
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
      autosave();
    });

    els.chkPreview.addEventListener('change', function () {
      M.state.view.preview = els.chkPreview.checked;
      R.paint();
      autosave();
    });

    document.getElementById('btnUndo').addEventListener('click', doUndo);
    document.getElementById('btnRedo').addEventListener('click', doRedo);
    var btnHistory = document.getElementById('btnHistory');
    if (btnHistory) btnHistory.addEventListener('click', openHistory);
    var historyClose = document.getElementById('historyClose');
    if (historyClose) historyClose.addEventListener('click', closeHistory);
    var historyModal = document.getElementById('historyModal');
    if (historyModal) historyModal.addEventListener('click', function (e) {
      if (e.target === this) closeHistory();
    });

    els.view.addEventListener('pointerdown', onPointerDown);
    els.view.addEventListener('pointermove', onPointerMove);
    els.view.addEventListener('pointerup', onPointerUp);
    els.view.addEventListener('pointercancel', onPointerUp);
    els.view.addEventListener('contextmenu', function (e) { e.preventDefault(); });

    els.stage.addEventListener('wheel', function (e) {
      e.preventDefault();
      var cur = M.layer();
      if (e.altKey && cur && cur.type === 'image' && !cur.locked) {
        var k = e.deltaY < 0 ? 1.03 : 1 / 1.03;
        M.beginEdit();
        cur.sx *= k;
        cur.sy *= k;
        clearTimeout(wheelEditTimer);
        wheelEditTimer = setTimeout(function () {
          commit();
          _.refreshProps();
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
          _.closeOutpaint();
        }
        return;
      }

      // 添加通知图弹窗打开时，仅响应 Esc 关闭
      var ntMask = document.getElementById('noticeModal');
      if (ntMask && !ntMask.hidden) {
        if (key === 'escape') {
          e.preventDefault();
          _.closeNoticePicker();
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

      // 配置成就弹窗打开时，仅响应 Esc 关闭
      var achMask = document.getElementById('achModal');
      if (achMask && !achMask.hidden) {
        if (key === 'escape') {
          e.preventDefault();
          _.closeAchConfig();
        }
        return;
      }

      // 历史快照弹窗打开时，仅响应 Esc 关闭
      var hmMask = document.getElementById('historyModal');
      if (hmMask && !hmMask.hidden) {
        if (key === 'escape') {
          e.preventDefault();
          closeHistory();
        }
        return;
      }

      // 自定义素材边框弹窗打开时，仅响应 Esc 关闭
      var cfMask = document.getElementById('customFrameModal');
      if (cfMask && !cfMask.hidden) {
        if (key === 'escape') {
          e.preventDefault();
          _.closeCustomFrameModal();
        }
        return;
      }

      // 导出主题包弹窗打开时，仅响应 Esc 关闭
      var tpMask = document.getElementById('tpModal');
      if (tpMask && !tpMask.hidden) {
        if (key === 'escape') {
          e.preventDefault();
          if (SNH.themepack && SNH.themepack.close) SNH.themepack.close();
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
          _.duplicateLayer();
          return;
        }
        if (key === 'c' && !typing) {
          e.preventDefault();
          _.copyLayer();
          return;
        }
        if (key === 'v' && !typing) {
          e.preventDefault();
          _.pasteLayer(e.shiftKey);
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
        if (M.selectedLayers().length || M.layer()) {
          e.preventDefault();
          deleteSelectedLayers();
        }
        return;
      }

      if (key === 'escape') {
        focusLayer(null);
        refreshLayers();
        _.refreshProps();
        R.paint();
        return;
      }

      // 方向键微调选中的可移动图层：方向键 1px，Shift + 方向键 10px
      if (key.indexOf('arrow') === 0) {
        var step = e.shiftKey ? 10 : 1;
        var ax = key === 'arrowleft' ? -step : key === 'arrowright' ? step : 0;
        var ay = key === 'arrowup' ? -step : key === 'arrowdown' ? step : 0;
        if (!ax && !ay) return;
        if (moveSelectedBy(ax, ay)) e.preventDefault();
        return;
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
    projectName = DEFAULT_PROJECT_NAME;
    if (SNH.themepack && SNH.themepack.setSaved) SNH.themepack.setSaved(null);
    M.state.view.guides = true;
    M.state.view.preview = false;
    _.noticeOpts.withText = true;
    _.noticeOpts.scale44 = true;
    _.noticeOpts.edge = true;
    M.state.docs = {};
    M.state.images = {};
    M.state.achievements = M.defaultAchievements();
    M.state.templateId = 'achievement';
    M.ensureDoc('achievement');
    M.state.activeSlotId = null;
    focusLayer(null);
    M.repairSelection();
    M.resetHistory();
    R.invalidate();
    setTool('move', true);
    fitView();
    refreshAll();
    refreshProjectName();
  }

  function init() {
    cacheDom();
    R.setViewCanvas(els.view);
    buildTabs();
    bindTopbar();
    bindStage();
    bindKeys();

    loadAutosaveData().then(function (data) {
      if (!data) {
        startFresh();
        return;
      }
      return applyProject(data, true).then(function () {
        toast('已恢复上次编辑的内容');
      });
    }).catch(startFresh);

    window.addEventListener('resize', function () {
      if (M.state.view.fit) fitView();
      else R.paint();
    });

    function flushBeforeLeave() {
      if (autosaveTimer) flushAutosave();
    }
    window.addEventListener('pagehide', flushBeforeLeave);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') flushBeforeLeave();
    });
    // 所有操作均已自动暂存，关闭 / 刷新页面时直接静默补齐暂存，不再弹出离开确认
    window.addEventListener('beforeunload', flushBeforeLeave);
  }

  SNH.ui = {
    beginSlotFileEdit: function () {
      M.beginEdit();
    },
    setSlotFile: function (slotId, base) {
      base = String(base || '').replace(/[\\/:*?"<>|]/g, '_').trim();
      if (!base) return false;
      var doc = M.doc();
      for (var i = 0; i < doc.slots.length; i++) {
        if (doc.slots[i].id !== slotId) continue;
        var s = doc.slots[i];
        if (s.file !== base) {
          s.file = base;
          var cards = els.slotList ? els.slotList.querySelectorAll('.slot') : [];
          if (cards[i]) {
            var metaEl = cards[i].querySelector('.slot-meta');
            var sp = metaEl ? metaEl.querySelector('span') : null;
            if (sp) sp.textContent = base + '.png';
          }
          var sfInput = document.getElementById('slotFileInput');
          if (sfInput && M.state.activeSlotId === slotId) sfInput.value = base;
          autosave();
        }
        return true;
      }
      return false;
    },
    endSlotFileEdit: function () {
      M.endEdit();
      autosave();
    },
    projectChanged: function () {
      autosave();
    },
    getProjectName: function () {
      return projectName;
    },
    isDefaultProjectName: function () {
      return isDefaultProjectName(projectName);
    }
  };

  _.KIND = KIND;
  _.alignSelectedLayers = alignSelectedLayers;
  _.autosave = autosave;
  _.block = block;
  _.btnRow = btnRow;
  _.clamp = clamp;
  _.commit = commit;
  _.distributeSelectedLayers = distributeSelectedLayers;
  _.els = els;
  _.fitView = fitView;
  _.focusLayer = focusLayer;
  _.groupSelectedLayers = groupSelectedLayers;
  _.h = h;
  _.hint = hint;
  _.labelRow = labelRow;
  _.maskBrush = maskBrush;
  _.mergeSelectedImages = mergeSelectedImages;
  _.refreshAll = refreshAll;
  _.refreshLayers = refreshLayers;
  _.refreshThumbs = refreshThumbs;
  _.renameGroupById = renameGroupById;
  _.round = round;
  _.schedulePaint = schedulePaint;
  _.selectGroupById = selectGroupById;
  _.sliderRow = sliderRow;
  _.syncers = syncers;
  _.toast = toast;
  _.ungroupById = ungroupById;
  _.ungroupSelectedLayers = ungroupSelectedLayers;
  _.init = init;

})();
