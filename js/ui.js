/* ===== SNH Backdrop Studio · 交互与界面 ===== */
(function () {
  'use strict';

  var SNH = window.SNH;
  var M = SNH.model;
  var R = SNH.render;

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
  var perfWarnAt = {};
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
    if (changed) {
      autosave();
    }
    return changed;
  };
  var aspectLock = true;   // 缩放锁：开启时拖动缩放手柄与输入 W/H 都保持等比
  var slotNameSync = true; // 组内图片：名称与导出文件名是否联动
  try {
    if (window.localStorage.getItem('snh_slot_name_sync') === '0') slotNameSync = false;
  } catch (e) { /* 忽略隐私模式等存储异常 */ }

  var DEFAULT_PROJECT_NAME = '未命名工程';
  var DEFAULT_DOC_TITLE = document.title;
  var projectName = DEFAULT_PROJECT_NAME;
  var projectNameInput = null;
  var decoCustomSummaryUpdater = null;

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
      card.addEventListener('contextmenu', function (e) {
        e.preventDefault();
        e.stopPropagation();
        if (M.state.activeSlotId !== slot.id) selectSlot(slot.id);
        openSlotCtxMenu(e.clientX, e.clientY, slot);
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
    refreshProps();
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
    refreshProps();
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
    refreshProps();
    R.paint();
    autosave();
    toast('已取消编组');
  }

  function layerRow(slot, L, index) {
    var selectedIds = M.state.selectedLayerIds || [];
    var row = h('div', 'layer' + (selectedIds.indexOf(L.id) >= 0 ? ' on' : '') + (L.visible ? '' : ' hidden') + (L.locked ? ' locked' : '') + (L.noSync ? ' nosync' : '') + (L.groupId ? ' in-group' : ''));
    var tag = h('span', 'ltype' + (L.type === 'gradient' ? ' g' : L.type === 'solid' ? ' s' : L.type === 'border' ? ' b' : L.type === 'line' ? ' l' : L.type === 'backdrop' ? ' u' : L.type === 'atmos' ? ' n' : L.type === 'deco' ? ' d' : L.type === 'text' ? ' t' : ''), KIND_TAG[L.type]);
    row.appendChild(tag);
    if (L.colorTag) row.appendChild(h('span', 'lcolor c-' + L.colorTag));
    row.appendChild(h('span', 'lname', L.name || KIND[L.type]));
    if (L.type === 'image' && L.asMask) row.appendChild(h('span', 'lmask-tag', '蒙版'));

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
    row.addEventListener('contextmenu', function (e) {
      e.preventDefault();
      e.stopPropagation();
      var sels = M.state.selectedLayerIds || [];
      if (sels.indexOf(L.id) < 0) selectLayer(L.id);
      openLayerCtxMenu(e.clientX, e.clientY, L);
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

  /* ---------- 图层右键菜单 / 颜色标签 ---------- */
  var LAYER_COLORS = [
    ['red', '红色', '#ff6b6b'], ['orange', '橙色', '#ff9f43'], ['yellow', '黄色', '#ffd166'],
    ['green', '绿色', '#5bd38b'], ['blue', '蓝色', '#5b9dff'], ['purple', '紫色', '#a78bfa'],
    ['pink', '粉色', '#f472b6']
  ];
  var layerCtxEl = null;

  function closeLayerCtxMenu() {
    if (layerCtxEl && layerCtxEl.parentNode) layerCtxEl.parentNode.removeChild(layerCtxEl);
    layerCtxEl = null;
  }

  function openLayerCtxMenu(x, y, L) {
    closeLayerCtxMenu();
    var menu = h('div', 'ctx-menu');
    menu.addEventListener('mousedown', function (e) { e.stopPropagation(); });
    menu.addEventListener('contextmenu', function (e) { e.preventDefault(); e.stopPropagation(); });
    function addItem(label, fn, opt) {
      var it = h('button', 'ctx-item' + (opt && opt.danger ? ' danger' : '') + (opt && opt.disabled ? ' disabled' : ''), label);
      it.type = 'button';
      if (opt && opt.disabled) it.disabled = true;
      it.addEventListener('click', function (e) {
        e.stopPropagation();
        closeLayerCtxMenu();
        fn();
      });
      menu.appendChild(it);
    }
    function addSep() { menu.appendChild(h('div', 'ctx-sep')); }

    addItem('重命名…', function () {
      var raw = window.prompt('重命名图层', L.name || KIND[L.type]);
      if (raw === null) return;
      var nv = String(raw).trim();
      M.beginEdit('重命名图层');
      L.name = nv || KIND[L.type];
      M.endEdit();
      refreshLayers();
      refreshProps();
      autosave();
    });
    addSep();
    addItem('复制数据', function () { copyLayer(); });
    addItem('原地复制', function () { duplicateLayer(); });
    addItem('粘贴为新图层', function () { pasteLayer(false); }, { disabled: !layerClip.length });
    addItem('删除图层', function () { deleteLayer(L.id); }, { danger: true });
    addSep();
    addItem(L.locked ? '解锁图层' : '锁定图层', function () { toggleLock(L); });
    addItem(L.visible ? '隐藏图层' : '显示图层', function () {
      M.beginEdit();
      L.visible = !L.visible;
      M.endEdit();
      refreshLayers();
      refreshThumbs();
      R.paint();
      autosave();
    });
    addItem(L.noSync ? '取消不同步' : '设为不同步', function () { toggleNoSync(L); });
    if (L.type === 'image') {
      addItem(L.asMask ? '取消图片蒙版' : '作为图片蒙版', function () {
        M.beginEdit('图片蒙版');
        if (!L.asMask) {
          L.asMask = true;
          if (typeof L.maskInvert !== 'boolean') L.maskInvert = false;
          if (typeof L.maskTargetId !== 'string') L.maskTargetId = '';
        } else {
          L.asMask = false;
        }
        M.endEdit();
        R.invalidate();
        refreshLayers();
        refreshThumbs();
        refreshProps();
        R.paint();
        autosave();
      });
    }
    addSep();
    menu.appendChild(h('div', 'ctx-title', '颜色标签'));
    var sw = h('div', 'ctx-swatches');
    function addSwatch(key, title, color) {
      var b = h('button', 'ctx-swatch' + (!key ? ' none' : '') + ((L.colorTag || '') === key ? ' on' : ''));
      b.type = 'button';
      b.title = title;
      if (color) b.style.background = color;
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        closeLayerCtxMenu();
        M.beginEdit('图层颜色标签');
        L.colorTag = key;
        M.endEdit();
        refreshLayers();
        autosave();
      });
      sw.appendChild(b);
    }
    addSwatch('', '无标签颜色', '');
    for (var ci = 0; ci < LAYER_COLORS.length; ci++) {
      addSwatch(LAYER_COLORS[ci][0], LAYER_COLORS[ci][1], LAYER_COLORS[ci][2]);
    }
    menu.appendChild(sw);
    document.body.appendChild(menu);
    var mr = menu.getBoundingClientRect();
    var left = Math.max(6, Math.min(x, window.innerWidth - mr.width - 6));
    var top = Math.max(6, Math.min(y, window.innerHeight - mr.height - 6));
    menu.style.left = left + 'px';
    menu.style.top = top + 'px';
    layerCtxEl = menu;
  }

  /* ---------- 组内图片右键菜单 ---------- */
  function openSlotCtxMenu(x, y, slot) {
    closeLayerCtxMenu();
    var menu = h('div', 'ctx-menu');
    menu.addEventListener('mousedown', function (e) { e.stopPropagation(); });
    menu.addEventListener('contextmenu', function (e) { e.preventDefault(); e.stopPropagation(); });
    function addItem(label, fn, opt) {
      var it = h('button', 'ctx-item' + (opt && opt.danger ? ' danger' : '') + (opt && opt.disabled ? ' disabled' : ''), label);
      it.type = 'button';
      if (opt && opt.disabled) it.disabled = true;
      it.addEventListener('click', function (e) {
        e.stopPropagation();
        closeLayerCtxMenu();
        fn();
      });
      menu.appendChild(it);
    }
    var doc = M.doc();
    addItem('重命名图片…', function () {
      var raw = window.prompt('重命名图片（同时修改导出文件名）', slot.label || '');
      if (raw === null) return;
      var nm = String(raw).trim();
      if (!nm) return;
      M.beginEdit('重命名图片');
      slot.label = nm;
      if (slotNameSync) {
        var nf = nm.replace(/\.png$/i, '').replace(/[\\/:*?"<>|]/g, '_');
        if (nf) slot.file = nf;
      }
      M.endEdit();
      refreshAll();
      autosave();
    });
    addItem('复制为新图片', function () { duplicateSlot(slot.id); });
    menu.appendChild(h('div', 'ctx-sep'));
    addItem('同步当前这张到组内其他图片', function () { syncGroup(); }, { disabled: doc.slots.length < 2 });
    addItem('清空本图图层', function () { clearSlot(); }, { disabled: !(slot.layers && slot.layers.length) });
    menu.appendChild(h('div', 'ctx-sep'));
    addItem('删除这张图', function () { removeSlot(slot.id); }, { danger: true, disabled: doc.slots.length <= 1 });
    document.body.appendChild(menu);
    var mr = menu.getBoundingClientRect();
    var left = Math.max(6, Math.min(x, window.innerWidth - mr.width - 6));
    var top = Math.max(6, Math.min(y, window.innerHeight - mr.height - 6));
    menu.style.left = left + 'px';
    menu.style.top = top + 'px';
    layerCtxEl = menu;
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
    refreshProps();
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
    refreshProps();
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

  function duplicateSlot(id) {
    var doc = M.doc();
    var idx = -1;
    for (var i = 0; i < doc.slots.length; i++) {
      if (doc.slots[i].id === id) idx = i;
    }
    if (idx < 0) return;
    var src = doc.slots[idx];
    var usedLabels = {};
    var usedFiles = {};
    doc.slots.forEach(function (s) {
      usedLabels[s.label] = 1;
      usedFiles[s.file] = 1;
    });
    var baseLabel = String(src.label || '图片').replace(/\s*副本(?:\s*\d+)?$/, '') + ' 副本';
    var label = baseLabel;
    var ln = 2;
    while (usedLabels[label]) { label = baseLabel + ' ' + ln; ln++; }
    var baseFile = String(src.file || 'image').replace(/_copy\d*$/i, '') + '_copy';
    var file = baseFile;
    var fn = 2;
    while (usedFiles[file]) { file = baseFile + fn; fn++; }
    M.beginEdit('复制图片');
    var copy = JSON.parse(JSON.stringify(src));
    copy.id = M.uid('sl');
    copy.key = 'extra_dup_' + Date.now();
    copy.label = label;
    copy.file = file;
    copy.layers.forEach(function (l) { l.id = M.uid('ly'); });
    doc.slots.splice(idx + 1, 0, copy);
    M.endEdit();
    M.state.activeSlotId = copy.id;
    focusLayer(null);
    refreshAll();
    autosave();
    toast('已复制为新图片「' + label + '」（可 Ctrl+Z 撤销）');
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
    refreshProps();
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
    refreshProps();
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
    refreshProps();
    R.paint();
    autosave();
  }

  function toggleLock(L) {
    if (!L) return;
    M.beginEdit();
    L.locked = !L.locked;
    M.endEdit();
    refreshLayers();
    refreshProps();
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
    refreshProps();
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
    refreshProps();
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
    refreshProps();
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
    refreshProps();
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
    refreshProps();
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
    refreshProps();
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
    refreshProps();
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
      refreshProps();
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

  /* ---------- 属性面板 ---------- */
  var propsKey = '';

  function refreshProps() {
    var host = els.props;
    var L0 = M.layer();
    var selKey = (M.state.selectedLayerIds || []).join(',');
    // 同一个图层重建面板（点样式 / 预设 / 对齐按钮等）时保留滚动位置，避免面板跳动
    var key = M.state.templateId + '|' + M.state.activeSlotId + '|' + (L0 ? L0.id + ':' + L0.type : '-') + '|' + selKey;
    var keepScroll = key === propsKey;
    var prevScroll = host.scrollTop;
    propsKey = key;

    host.innerHTML = '';
    syncers.length = 0;

    function settle() {
      host.scrollTop = keepScroll ? prevScroll : 0;
    }

    var doc = M.canvasDoc(M.slot(), M.doc());
    var L = M.layer();

    var selected = M.selectedLayers();
    if (selected.length > 1) {
      var mb = block('多选图层', selected.length + ' 个');
      mb.body.appendChild(hint('已选中 ' + selected.length + ' 个图层：在画布上拖动可一起移动，拖动外框手柄可一起缩放' +
        (R.groupRotatable(selected) ? ' / 旋转' : '') +
        '；在图层列表或画布上按住 Ctrl 增减选择、按住 Shift 连选。'));
      var mopRow = h('div', 'frow layer-ops');
      mopRow.appendChild(h('label', 'flabel', '图层操作'));
      var mopBox = h('div', 'inline op-checks');
      var anyVis = false;
      var allVis = true;
      var anyLock = false;
      var allLock = true;
      selected.forEach(function (sL) {
        if (sL.visible) anyVis = true; else allVis = false;
        if (sL.locked) anyLock = true; else allLock = false;
      });
      var mVisWrap = h('label', 'check');
      mVisWrap.title = '一起显示 / 隐藏所选图层';
      var mVisCb = document.createElement('input');
      mVisCb.type = 'checkbox';
      mVisCb.checked = anyVis;
      mVisCb.indeterminate = anyVis && !allVis;
      mVisCb.addEventListener('change', function () {
        M.beginEdit();
        selected.forEach(function (sL) { sL.visible = mVisCb.checked; });
        M.endEdit();
        refreshLayers();
        refreshThumbs();
        R.paint();
        autosave();
      });
      mVisWrap.appendChild(mVisCb);
      mVisWrap.appendChild(h('span', null, '显示'));
      var mLockWrap = h('label', 'check');
      mLockWrap.title = '一起锁定 / 解锁所选图层';
      var mLockCb = document.createElement('input');
      mLockCb.type = 'checkbox';
      mLockCb.checked = anyLock;
      mLockCb.indeterminate = anyLock && !allLock;
      mLockCb.addEventListener('change', function () {
        M.beginEdit();
        selected.forEach(function (sL) { sL.locked = mLockCb.checked; });
        M.endEdit();
        refreshLayers();
        R.paint();
        autosave();
        toast(mLockCb.checked ? '已锁定所选图层' : '已解锁所选图层');
      });
      mLockWrap.appendChild(mLockCb);
      mLockWrap.appendChild(h('span', null, '锁定'));
      mopBox.appendChild(mVisWrap);
      mopBox.appendChild(mLockWrap);
      mopRow.appendChild(mopBox);
      mb.body.appendChild(mopRow);

      function selActBtn(label, title, fn) {
        var btn = h('button', 'mini', label);
        btn.type = 'button';
        btn.title = title;
        btn.addEventListener('click', fn);
        return btn;
      }
      var groupBtns = h('div', 'btn-row');
      groupBtns.appendChild(selActBtn('编组所选', '把所选图层编为一组，之后可一键选中整组并统一显示 / 隐藏', groupSelectedLayers));
      groupBtns.appendChild(selActBtn('取消编组', '取消所选图层所属的分组（不删除图层）', ungroupSelectedLayers));
      mb.body.appendChild(groupBtns);

      // 所选图层同属一个分组时，在右侧操作栏重命名分组，避免在图层列表里误触
      var commonGid = selected[0].groupId || '';
      if (commonGid) {
        for (var gi = 1; gi < selected.length; gi++) {
          if (selected[gi].groupId !== commonGid) { commonGid = ''; break; }
        }
      }
      if (commonGid) {
        var rnRow = h('div', 'frow');
        rnRow.appendChild(h('label', 'flabel', '分组名称'));
        var rnInp = document.createElement('input');
        rnInp.type = 'text';
        rnInp.className = 'text';
        rnInp.id = 'groupRenameInput';
        rnInp.maxLength = 24;
        rnInp.value = selected[0].groupName || '分组';
        rnInp.placeholder = '分组名称';
        rnInp.title = '修改后按 Enter 或失焦保存，Esc 取消';
        var rnDone = false;
        function commitGroupRename() {
          if (rnDone) return;
          rnDone = true;
          if (!renameGroupById(commonGid, rnInp.value)) {
            rnInp.value = selected[0].groupName || '分组';
            refreshProps();
          }
        }
        rnInp.addEventListener('keydown', function (e) {
          e.stopPropagation();
          if (e.key === 'Enter') { e.preventDefault(); commitGroupRename(); }
          else if (e.key === 'Escape') { e.preventDefault(); rnDone = true; rnInp.value = selected[0].groupName || '分组'; rnInp.blur(); }
        });
        rnInp.addEventListener('blur', commitGroupRename);
        var rnBox = h('div', 'inline');
        rnBox.appendChild(rnInp);
        rnRow.appendChild(rnBox);
        mb.body.appendChild(rnRow);
      }

      var alignRow = h('div', 'btn-row align-row');
      alignRow.appendChild(selActBtn('左对齐', '把所选图层左边缘对齐到画布左边', function () { alignSelectedLayers('left'); }));
      alignRow.appendChild(selActBtn('水平居中', '把所选图层水平居中对齐到画布中线', function () { alignSelectedLayers('hcenter'); }));
      alignRow.appendChild(selActBtn('右对齐', '把所选图层右边缘对齐到画布右边', function () { alignSelectedLayers('right'); }));
      alignRow.appendChild(selActBtn('顶对齐', '把所选图层上边缘对齐到画布顶部', function () { alignSelectedLayers('top'); }));
      alignRow.appendChild(selActBtn('垂直居中', '把所选图层垂直居中对齐到画布中线', function () { alignSelectedLayers('vcenter'); }));
      alignRow.appendChild(selActBtn('底对齐', '把所选图层下边缘对齐到画布底部', function () { alignSelectedLayers('bottom'); }));
      mb.body.appendChild(alignRow);
      var distRow = h('div', 'btn-row align-row');
      distRow.appendChild(selActBtn('水平等距', '至少选择 3 个图层：保持首尾不动，让中间图层水平等距分布', function () { distributeSelectedLayers('h'); }));
      distRow.appendChild(selActBtn('垂直等距', '至少选择 3 个图层：保持首尾不动，让中间图层垂直等距分布', function () { distributeSelectedLayers('v'); }));
      mb.body.appendChild(distRow);
      mb.body.appendChild(hint('对齐以画布为基准；等距分布以所选图层首尾位置为准。拖动 / 缩放时仍会自动按边缘吸附画布与其他图层。'));
      var allImageSel = selected.every(function (sL) { return sL.type === 'image'; });
      if (allImageSel) {
        var mergeRow = h('div', 'btn-row');
        var mergeBtn = h('button', 'mini', '合并图片');
        mergeBtn.id = 'btnMergeImages';
        mergeBtn.title = '把所选图片图层按当前显示效果合并为一张图片图层（可撤销）';
        mergeBtn.addEventListener('click', mergeSelectedImages);
        mergeRow.appendChild(mergeBtn);
        mb.body.appendChild(mergeRow);
      }
      host.appendChild(mb.root);
      settle();
      return;
    }

    if (!L) {
      var curSlot = M.slot();
      if (curSlot) {
        var sBlock = block(curSlot.label || '组内图片', '组内图片');
        var sNameIn = document.createElement('input');
        sNameIn.type = 'text';
        sNameIn.className = 'text';
        sNameIn.id = 'slotNameInput';
        sNameIn.value = curSlot.label || '';
        sNameIn.placeholder = '名称';
        var sFileIn = document.createElement('input');
        sFileIn.type = 'text';
        sFileIn.className = 'text mono';
        sFileIn.id = 'slotFileInput';
        sFileIn.value = curSlot.file || '';
        sFileIn.placeholder = '导出文件名';
        var syncCb = document.createElement('input');
        syncCb.type = 'checkbox';
        syncCb.id = 'chkSlotSyncName';
        syncCb.checked = slotNameSync;
        var syncWrap = h('label', 'check');
        syncWrap.title = '勾选后，修改「名称」或「导出文件名」时会自动同步到另一个';
        syncWrap.appendChild(syncCb);
        syncWrap.appendChild(h('span', null, '同步名称'));

        var sDirty = false;
        function beginSlotFieldEdit() {
          if (!sDirty) {
            M.beginEdit();
            sDirty = true;
          }
        }
        function cleanSlotFile(v) {
          var s = String(v || '').trim();
          if (/\.png$/i.test(s)) s = s.replace(/\.png$/i, '');
          return s.replace(/[\\/:*?"<>|]/g, '_');
        }
        function paintSlotCard() {
          var docNow = M.doc();
          var idx = docNow.slots.indexOf(curSlot);
          var cards = els.slotList ? els.slotList.querySelectorAll('.slot') : [];
          if (idx >= 0 && cards[idx]) {
            var nb = cards[idx].querySelector('.slot-meta b');
            var ns = cards[idx].querySelector('.slot-meta span');
            if (nb) nb.textContent = curSlot.label;
            if (ns) ns.textContent = curSlot.file + '.png';
          }
          sBlock.title.textContent = curSlot.label || '组内图片';
        }

        sNameIn.addEventListener('input', function () {
          beginSlotFieldEdit();
          curSlot.label = sNameIn.value;
          if (slotNameSync) {
            curSlot.file = cleanSlotFile(sNameIn.value);
            sFileIn.value = curSlot.file;
          }
          paintSlotCard();
        });
        sNameIn.addEventListener('change', function () {
          beginSlotFieldEdit();
          var nm = sNameIn.value.trim();
          if (!nm) nm = sDirty && curSlot.label ? curSlot.label.trim() : '未命名';
          if (!nm) nm = '未命名';
          curSlot.label = nm;
          sNameIn.value = nm;
          if (slotNameSync) {
            var nf = cleanSlotFile(nm) || 'image';
            curSlot.file = nf;
            sFileIn.value = nf;
          }
          paintSlotCard();
          sDirty = false;
          commit();
        });

        sFileIn.addEventListener('input', function () {
          beginSlotFieldEdit();
          if (slotNameSync) {
            curSlot.label = sFileIn.value;
            sNameIn.value = sFileIn.value;
          }
          curSlot.file = cleanSlotFile(sFileIn.value);
          paintSlotCard();
        });
        sFileIn.addEventListener('change', function () {
          beginSlotFieldEdit();
          var v = cleanSlotFile(sFileIn.value);
          if (!v) v = cleanSlotFile(curSlot.label) || 'image';
          curSlot.file = v;
          sFileIn.value = v;
          if (slotNameSync) {
            curSlot.label = v;
            sNameIn.value = v;
          }
          paintSlotCard();
          sDirty = false;
          commit();
        });

        syncCb.addEventListener('change', function () {
          slotNameSync = syncCb.checked;
          try { window.localStorage.setItem('snh_slot_name_sync', slotNameSync ? '1' : '0'); } catch (e) { /* 忽略 */ }
          if (slotNameSync) {
            var sf = cleanSlotFile(curSlot.label) || 'image';
            if (curSlot.file !== sf) {
              M.beginEdit();
              curSlot.file = sf;
              M.endEdit();
              sFileIn.value = sf;
              paintSlotCard();
              autosave();
            }
          }
          toast(slotNameSync ? '已开启同步名称' : '已关闭同步名称');
        });

        sBlock.body.appendChild(labelRow('名称', sNameIn));
        var sFileBox = h('div', 'inline');
        sFileBox.appendChild(sFileIn);
        sFileBox.appendChild(h('span', 'dim', '.png'));
        sBlock.body.appendChild(labelRow('导出文件名', sFileBox));
        sBlock.body.appendChild(labelRow('', [syncWrap]));
        host.appendChild(sBlock.root);
      }
      var b0 = block('画布', null);
      var isPoster = doc.tplId === 'poster';
      b0.body.appendChild(hint(isPoster
        ? '点上方「图片」导入底图，或点「通知图」把做好的成就 / 好友 / 启动通知图加入画布排版。\n拖动、缩放、旋转与通知模板一致；滚轮缩放视图，空白处拖动平移。'
        : '在画布中点击图片即可选中；按下 G 切到渐变工具后，在画布上拖拽可直接拉出渐变。\n滚轮缩放视图，中键拖拽平移。'));
      var resetSizeBtn = h('button', 'mini', '↺');
      resetSizeBtn.type = 'button';
      resetSizeBtn.id = 'btnSlotReset';
      resetSizeBtn.title = '恢复模板默认尺寸';
      resetSizeBtn.addEventListener('click', function (e) {
        e.preventDefault();
        resetSlotSize();
      });
      b0.body.appendChild(labelRow('尺寸', [
        makeDocNum('w'), h('span', 'dim', '×'), makeDocNum('h'), resetSizeBtn
      ]));
      b0.body.appendChild(labelRow('底色', makeBgColor()));
      if (!isPoster) b0.body.appendChild(hint((M.GUIDES[doc.tplId] || {}).note || ''));
      host.appendChild(b0.root);
      settle();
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

    // 图层操作：显示 / 锁定 两个并排勾选框
    var opRow = h('div', 'frow layer-ops');
    opRow.appendChild(h('label', 'flabel', '图层操作'));
    var opBox = h('div', 'inline op-checks');
    var visWrap = h('label', 'check');
    visWrap.title = L.visible ? '当前已显示，取消勾选隐藏图层' : '当前已隐藏，勾选显示图层';
    var visCb = document.createElement('input');
    visCb.type = 'checkbox';
    visCb.checked = !!L.visible;
    visCb.addEventListener('change', function () {
      M.beginEdit();
      L.visible = visCb.checked;
      M.endEdit();
      refreshLayers();
      refreshThumbs();
      R.paint();
      autosave();
      toast(L.visible ? '已显示图层' : '已隐藏图层');
    });
    visWrap.appendChild(visCb);
    visWrap.appendChild(h('span', null, '显示'));
    var lockWrap = h('label', 'check');
    lockWrap.title = L.locked
      ? '当前已锁定：画布上不可拖动 / 缩放 / 旋转或误选，取消勾选解锁'
      : '锁定图层：防止在画布上误拖动 / 缩放 / 旋转';
    var lockCb = document.createElement('input');
    lockCb.type = 'checkbox';
    lockCb.checked = !!L.locked;
    lockCb.addEventListener('change', function () {
      M.beginEdit();
      L.locked = lockCb.checked;
      M.endEdit();
      refreshLayers();
      R.paint();
      autosave();
      toast(L.locked ? '已锁定图层' : '已解锁图层');
    });
    lockWrap.appendChild(lockCb);
    lockWrap.appendChild(h('span', null, '锁定'));
    var noSyncWrap = h('label', 'check');
    noSyncWrap.title = L.noSync
      ? '当前已设为不同步：同步到组内时保留本图该图层，且不会复制到其他图；取消勾选恢复同步'
      : '不同步：同步到组内时保留本图该图层，且不会复制到其他图';
    var noSyncCb = document.createElement('input');
    noSyncCb.type = 'checkbox';
    noSyncCb.checked = !!L.noSync;
    noSyncCb.addEventListener('change', function () {
      M.beginEdit();
      L.noSync = noSyncCb.checked;
      M.endEdit();
      refreshLayers();
      R.paint();
      autosave();
      toast(L.noSync ? '已设为不同步（同步到组内时保留本图，不会复制出去）' : '已取消不同步');
    });
    noSyncWrap.appendChild(noSyncCb);
    noSyncWrap.appendChild(h('span', null, '不同步'));
    opBox.appendChild(visWrap);
    opBox.appendChild(lockWrap);
    opBox.appendChild(noSyncWrap);
    opRow.appendChild(opBox);
    b.body.appendChild(opRow);

    if (L.groupId) {
      var gRow = h('div', 'btn-row');
      var gSelBtn = h('button', 'mini', '选择整组');
      gSelBtn.type = 'button';
      gSelBtn.title = '选中同一分组内的全部图层';
      gSelBtn.addEventListener('click', function () { selectGroupById(L.groupId); });
      gRow.appendChild(gSelBtn);
      var gUngBtn = h('button', 'mini', '取消编组');
      gUngBtn.type = 'button';
      gUngBtn.title = '取消这个分组（不删除图层）';
      gUngBtn.addEventListener('click', function () { ungroupById(L.groupId); });
      gRow.appendChild(gUngBtn);
      b.body.appendChild(gRow);
      b.body.appendChild(hint('属于「' + (L.groupName || '分组') + '」，可在图层列表点击分组标题一次选中整组。'));
    }

    host.appendChild(b.root);

    if (L.type === 'image') buildImageProps(host, L, doc);
    else if (L.type === 'gradient') buildGradientProps(host, L, doc);
    else if (L.type === 'border') buildBorderProps(host, L, doc);
    else if (L.type === 'line') buildLineProps(host, L, doc);
    else if (L.type === 'backdrop') buildBackdropProps(host, L, doc);
    else if (L.type === 'atmos') buildAtmosProps(host, L, doc);
    else if (L.type === 'deco') buildDecoProps(host, L, doc);
    else if (L.type === 'text') buildTextProps(host, L, doc);
    else buildSolidProps(host, L);
    settle();
  }

  function makeDocNum(which) {
    var slot = M.slot();
    var canvas = M.canvasDoc(slot, M.doc());
    var input = document.createElement('input');
    input.type = 'number';
    input.className = 'num';
    input.min = 16;
    input.max = 4096;
    input.id = which === 'w' ? 'slotWInput' : 'slotHInput';
    input.value = canvas[which];
    input.addEventListener('change', function () {
      var v = parseInt(input.value, 10);
      if (isNaN(v)) {
        var cur = M.canvasDoc(M.slot(), M.doc());
        input.value = cur[which];
        return;
      }
      var now = M.canvasDoc(M.slot(), M.doc());
      setSlotSize(which === 'w' ? v : now.w, which === 'h' ? v : now.h);
    });
    return input;
  }

  function makeBgColor() {
    var slot = M.slot();
    var canvas = M.canvasDoc(slot, M.doc());
    var wrap = h('div', 'inline');
    var textInput = document.createElement('input');
    textInput.type = 'text';
    textInput.className = 'text mono';
    textInput.id = 'slotBgTextInput';
    textInput.spellcheck = false;
    textInput.value = canvas.bg;
    var field = makeColorField(canvas.bg, {
      onLive: function (hex) {
        var s = M.slot();
        if (!s) return;
        s.bg = hex;
        setColorField(field, hex);
        textInput.value = hex;
        R.invalidate();
        R.paint();
      },
      onCommit: function () { autosave(); refreshThumbs(); }
    });
    field.id = 'slotBgField';
    textInput.addEventListener('change', function () {
      var s = M.slot();
      if (!s) return;
      var v = parseHex6(textInput.value);
      if (!v) {
        textInput.value = M.canvasDoc(s, M.doc()).bg;
        return;
      }
      var curBg = s.bg || M.doc().bg;
      if (v === curBg) {
        textInput.value = v;
        return;
      }
      M.beginEdit();
      s.bg = v;
      M.endEdit();
      setColorField(field, v);
      textInput.value = v;
      R.invalidate();
      refreshThumbs();
      R.paint();
      autosave();
    });
    wrap.appendChild(field);
    wrap.appendChild(textInput);
    return wrap;
  }

  function setSlotSize(w, h) {
    var slot = M.slot();
    if (!slot) return;
    var doc = M.doc();
    w = clamp(Math.round(w), 16, 4096);
    h = clamp(Math.round(h), 16, 4096);
    var curW = Number(slot.w) || doc.w;
    var curH = Number(slot.h) || doc.h;
    if (w === curW && h === curH) return;
    M.beginEdit();
    slot.w = w;
    slot.h = h;
    M.endEdit();
    R.invalidate();
    refreshAll();
    if (M.state.view.fit) fitView();
    autosave();
  }

  function resetSlotSize() {
    var slot = M.slot();
    if (!slot) return;
    var doc = M.doc();
    var tpl = M.templateById(doc.tplId);
    var curW = Number(slot.w) || doc.w;
    var curH = Number(slot.h) || doc.h;
    if (curW === tpl.w && curH === tpl.h) return;
    M.beginEdit();
    slot.w = tpl.w;
    slot.h = tpl.h;
    M.endEdit();
    R.invalidate();
    refreshAll();
    if (M.state.view.fit) fitView();
    autosave();
    toast('已恢复模板默认尺寸');
  }

  /* 按 L.notice 里的最新文案（及原通知的最新画面）重新生成通知图，保留图层变换 */
  function applyNoticeTexts(L) {
    if (!L || !L.notice) return;
    var info = L.notice;
    var srcDoc = M.state.docs[info.tplId];
    var srcSlot = null;
    if (srcDoc) {
      for (var i = 0; i < srcDoc.slots.length; i++) {
        if (srcDoc.slots[i].id === info.slotId) srcSlot = srcDoc.slots[i];
      }
    }
    if (!srcDoc || !srcSlot) {
      toast('原通知模板的数据已丢失，无法重新生成', 'err');
      return;
    }
    var cv = R.roundCorners(R.buildNotice(srcDoc, srcSlot, info.texts, info.iconSrc || ''), M.cornerRadius(srcDoc));
    if (info.edge) cv = R.addEdgeLine(cv, M.cornerRadius(srcDoc));
    var dataUrl = cv.toDataURL('image/png');
    M.addImageFromSrc(dataUrl, L.name).then(function (rec) {
      M.beginEdit();
      L.srcId = rec.id;
      M.endEdit();
      R.invalidate();
      refreshLayers();
      refreshThumbs();
      refreshProps();
      R.paint();
      autosave();
      toast('已按最新文案与头像更新通知图');
    }, function () {
      toast('通知图生成失败', 'err');
    });
  }

  /* ---------- 图片属性 ---------- */
  function imageVisibleRectUi(L, doc) {
    var bb = R.layerBBox(L);
    if (!bb) return null;
    var x = Math.max(bb.x, 0);
    var y = Math.max(bb.y, 0);
    var w = Math.min(bb.x + bb.w, doc.w) - x;
    var h = Math.min(bb.y + bb.h, doc.h) - y;
    if (w <= 0 || h <= 0) return null;
    return { x: x, y: y, w: w, h: h };
  }

  function applyMaskBrushAt(L, p, mode) {
    var slot = M.slot();
    var doc = M.canvasDoc(slot, M.doc());
    var r = imageVisibleRectUi(L, doc);
    if (!r) return false;
    var mk = M.ensureImageMask(L);
    var nx = clamp((p.x - r.x) / r.w, 0, 1);
    var ny = clamp((p.y - r.y) / r.h, 0, 1);
    var rr = clamp(maskBrush.radius / Math.max(1, Math.min(r.w, r.h)), 0.005, 0.5);
    var last = mk.strokes[mk.strokes.length - 1];
    if (last && Math.hypot((last.x - nx) * r.w, (last.y - ny) * r.h) < maskBrush.radius * 0.3) return false;
    mk.strokes.push({ mode: mode === 'keep' ? 'keep' : 'erase', x: nx, y: ny, r: rr });
    return true;
  }

  function buildImageProps(host, L, doc) {
    var rec = M.imgOf(L.srcId);
    if (!rec) {
      var miss = block('图片');
      miss.body.appendChild(hint('这张图片的数据已丢失，请重新导入。'));
      host.appendChild(miss.root);
      return;
    }

    // 海报「通知图」：可自定义预览通知的三行文字并重新生成
    if (L.notice) {
      var info = L.notice;
      var nb = block('通知图文案', '可自定义');
      var rowLabels = info.tplId === 'boot' ? ['标题', '名称', '在线人数'] : ['标题', '名称', '描述'];
      if (!info.texts || !info.texts.length) info.texts = M.previewTexts(info.tplId, '') || ['', '', ''];
      while (info.texts.length < 3) info.texts.push('');

      // 通知图头像：可单独上传覆盖；未单独设置时跟随「配置成就」对应槽位图标或占位图标
      var srcSlotInfo = null;
      var sdocInfo = M.state.docs[info.tplId];
      if (sdocInfo) {
        for (var si = 0; si < sdocInfo.slots.length; si++) {
          if (sdocInfo.slots[si].id === info.slotId) srcSlotInfo = sdocInfo.slots[si];
        }
      }
      var avaRec = info.iconSrc ? M.imgOf(info.iconSrc) : (srcSlotInfo ? M.achIconRec(srcSlotInfo.key) : null);
      var avaRow = h('div', 'notice-ava-row');
      avaRow.appendChild(h('span', 'notice-ava-label', '头像'));
      if (avaRec && avaRec.src) {
        var aim = document.createElement('img');
        aim.className = 'notice-ava';
        aim.src = avaRec.src;
        aim.alt = '';
        avaRow.appendChild(aim);
      } else {
        avaRow.appendChild(h('span', 'notice-ava notice-ava-ph', 'SNH'));
      }
      var avaFile = document.createElement('input');
      avaFile.type = 'file';
      avaFile.accept = 'image/*';
      avaFile.hidden = true;
      var avaUp = h('button', 'mini', '上传头像');
      avaUp.type = 'button';
      avaUp.title = '上传自定义头像 / 图标，替换这张通知图的头像位';
      avaUp.addEventListener('click', function () { avaFile.click(); });
      avaFile.addEventListener('change', function () {
        if (!avaFile.files || !avaFile.files[0]) return;
        var f = avaFile.files[0];
        avaFile.value = '';
        M.addImageFromFile(f).then(function (rec) {
          M.beginEdit();
          info.iconSrc = rec.id;
          applyNoticeTexts(L);
        }, function () {
          toast('头像读取失败：' + (f.name || '文件'), 'err');
        });
      });
      avaRow.appendChild(avaUp);
      avaRow.appendChild(avaFile);
      if (info.iconSrc) {
        var avaClr = h('button', 'mini', '清除');
        avaClr.type = 'button';
        avaClr.title = '清除单独设置的头像，恢复为配置成就里的图标或占位图标';
        avaClr.addEventListener('click', function () {
          M.beginEdit();
          info.iconSrc = '';
          applyNoticeTexts(L);
        });
        avaRow.appendChild(avaClr);
      }
      nb.body.appendChild(avaRow);

      var textDirty = false;
      for (var ni = 0; ni < 3; ni++) {
        (function (idx) {
          var inp = document.createElement('input');
          inp.type = 'text';
          inp.className = 'text';
          inp.value = info.texts[idx];
          inp.addEventListener('input', function () {
            if (!textDirty) {
              M.beginEdit();
              textDirty = true;
            }
            info.texts[idx] = inp.value;
          });
          inp.addEventListener('change', function () {
            textDirty = false;
            commit();
          });
          nb.body.appendChild(labelRow(rowLabels[idx], inp));
        })(ni);
      }
      nb.body.appendChild(btnRow([{
        label: '应用修改', title: '按当前头像与文案重新生成通知图（位置、大小、旋转保持不变，也会同步原通知的最新效果）',
        run: function () { applyNoticeTexts(L); }
      }]));
      var srcTplLabel = M.templateById(info.tplId).label;
      nb.body.appendChild(hint('来源：' + srcTplLabel + '。修改头像或上方文字后点「应用修改」重新生成这张通知图。'));
      host.appendChild(nb.root);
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

    // 边缘淡出：四个方向可同时开启，多个方向叠加时角落按两边共同淡出
    var fadeSidesCur = M.fadeSides(L);
    L.fade.sides = fadeSidesCur;
    function syncFadeEdge() {
      var order = ['left', 'right', 'top', 'bottom'];
      L.fade.edge = 'none';
      for (var fi = 0; fi < order.length; fi++) {
        if (L.fade.sides[order[fi]]) { L.fade.edge = order[fi]; break; }
      }
    }
    b.body.appendChild(btnRow([
      { label: fadeSidesCur.left ? '左侧淡出 ✓' : '左侧淡出', on: fadeSidesCur.left, run: function () { L.fade.sides.left = !L.fade.sides.left; syncFadeEdge(); } },
      { label: fadeSidesCur.right ? '右侧淡出 ✓' : '右侧淡出', on: fadeSidesCur.right, run: function () { L.fade.sides.right = !L.fade.sides.right; syncFadeEdge(); } },
      { label: fadeSidesCur.top ? '顶部淡出 ✓' : '顶部淡出', on: fadeSidesCur.top, run: function () { L.fade.sides.top = !L.fade.sides.top; syncFadeEdge(); } },
      { label: fadeSidesCur.bottom ? '底部淡出 ✓' : '底部淡出', on: fadeSidesCur.bottom, run: function () { L.fade.sides.bottom = !L.fade.sides.bottom; syncFadeEdge(); } }
    ]));

    b.body.appendChild(sliderRow({
      label: '淡出范围',
      min: 0, max: 100, step: 1,
      value: L.fade.size,
      format: function (v) { return Math.round(v) + '%'; },
      get: function () { return L.fade.size; },
      onInput: function (v) { L.fade.size = v; }
    }));

    host.appendChild(b.root);

    // 形状蒙版（预设）：用预设形状把图片擦成透明，露出底下的纯色或图片
    var mk = M.ensureImageMask(L);
    var bm = block('形状蒙版', (M.IMAGE_MASKS.length - 1) + ' 种');
    var mgrid = h('div', 'bstyles');
    M.IMAGE_MASKS.forEach(function (st) {
      var mbtn = h('button', 'bstyle' + (mk.preset === st[0] ? ' on' : ''));
      mbtn.type = 'button';
      mbtn.title = st[1];
      var mcv = document.createElement('canvas');
      mbtn.appendChild(mcv);
      mbtn.appendChild(h('span', null, st[1]));
      mbtn.addEventListener('click', function () {
        M.beginEdit('蒙版预设');
        M.ensureImageMask(L).preset = st[0];
        M.endEdit();
        R.hideSelection = true;
        R.invalidate();
        refreshLayers();
        refreshThumbs();
        refreshProps();
        R.paint();
        autosave();
      });
      mgrid.appendChild(mbtn);
      R.drawImageMaskSample(mcv, st[0], mk.edge);
    });
    bm.body.appendChild(mgrid);
    if (mk.preset !== 'none') {
      bm.body.appendChild(selectRow('擦除方向', M.IMAGE_MASK_EDGES, mk.edge, function (v) {
        M.ensureImageMask(L).edge = v;
      }, '擦除方向决定从图片哪一侧开始擦成透明，从而露出下面的纯色或图片背景。'));
      bm.body.appendChild(sliderRow({
        label: '擦除范围',
        min: 0, max: 100, step: 1,
        value: Math.round(mk.size),
        format: function (v) { return Math.round(v) + '%'; },
        get: function () { return Math.round(M.ensureImageMask(L).size); },
        onInput: function (v) { M.ensureImageMask(L).size = v; }
      }));
      bm.body.appendChild(sliderRow({
        label: '边缘位置',
        min: -40, max: 40, step: 1,
        value: Math.round(mk.offset),
        format: function (v) { var n = Math.round(v); return (n > 0 ? '+' : '') + n + '%'; },
        get: function () { return Math.round(M.ensureImageMask(L).offset); },
        onInput: function (v) { M.ensureImageMask(L).offset = v; }
      }));
      bm.body.appendChild(sliderRow({
        label: '羽化程度',
        min: 0, max: 100, step: 1,
        value: Math.round(mk.feather),
        format: function (v) { return Math.round(v) + '%'; },
        get: function () { return Math.round(M.ensureImageMask(L).feather); },
        onInput: function (v) { M.ensureImageMask(L).feather = v; }
      }));
      bm.body.appendChild(sliderRow({
        label: '粗糙强度',
        min: 0, max: 100, step: 1,
        value: Math.round(mk.rough),
        format: function (v) { return Math.round(v) + '%'; },
        get: function () { return Math.round(M.ensureImageMask(L).rough); },
        onInput: function (v) { M.ensureImageMask(L).rough = v; }
      }));
      bm.body.appendChild(btnRow([
        {
          label: mk.invert ? '反转蒙版 ✓' : '反转蒙版',
          title: '把保留与擦除区域互换，快速尝试相反效果',
          on: mk.invert,
          run: function () {
            var cur = M.ensureImageMask(L);
            cur.invert = !cur.invert;
          }
        },
        {
          label: '重置蒙版',
          title: '恢复当前预设的默认参数，并清空反转与补刷',
          run: function () {
            var cur = M.ensureImageMask(L);
            var keepPreset = cur.preset;
            L.mask = M.emptyImageMask();
            L.mask.preset = keepPreset;
            maskBrush.mode = null;
          }
        },
        {
          label: '换一组笔触',
          title: '保持当前参数，重新随机生成当前预设的形状',
          run: function () {
            var cur = M.ensureImageMask(L);
            cur.seed = (Math.round(Number(cur.seed) || 7) + 1 + Math.floor(Math.random() * 9)) % 99991;
          }
        }
      ]));
      var brushRow = h('div', 'btn-row bstyle-brush');
      function brushModeBtn(label, mode, tip) {
        var bb = h('button', 'mini' + (maskBrush.mode === mode ? ' on' : ''), label);
        bb.type = 'button';
        bb.title = tip;
        bb.addEventListener('click', function () {
          maskBrush.mode = maskBrush.mode === mode ? null : mode;
          refreshProps();
          R.paint();
        });
        return bb;
      }
      brushRow.appendChild(brushModeBtn('补刷擦除', 'erase', '开启后在画布上按住左键涂抹，把预设未擦到的区域补擦成透明'));
      brushRow.appendChild(brushModeBtn('恢复保留', 'keep', '开启后在画布上按住左键涂抹，把被擦掉的区域恢复显示'));
      if (mk.strokes.length) {
        var clearBrushBtn = h('button', 'mini', '清除补刷');
        clearBrushBtn.type = 'button';
        clearBrushBtn.title = '清除当前蒙版上的所有补刷/恢复笔触';
        clearBrushBtn.addEventListener('click', function () {
          M.beginEdit('清除蒙版补刷');
          M.ensureImageMask(L).strokes = [];
          maskBrush.mode = null;
          M.endEdit();
          R.invalidate();
          refreshThumbs();
          refreshProps();
          R.paint();
          autosave();
        });
        brushRow.appendChild(clearBrushBtn);
      }
      bm.body.appendChild(brushRow);
      bm.body.appendChild(hint(maskBrush.mode
        ? ('补刷已开启：在画布上按住左键' + (maskBrush.mode === 'keep' ? '恢复保留' : '擦除') + '（当前 ' + mk.strokes.length + ' 笔），再点一次按钮关闭。')
        : '补刷：点「补刷擦除」或「恢复保留」后，在画布上按住左键局部涂抹微调预设效果。'));
    }
    bm.body.appendChild(hint('蒙版预设共 20 种擦除形状（笔刷、泼墨、浪花、剑影、烈焰、羽毛、花瓣、星芒、撕纸、云雾、网点等），可调方向 / 范围 / 位置 / 羽化 / 粗糙强度；擦除区域会透出下面的纯色或图片背景，可与上方「边缘淡出」同时使用。'));
    host.appendChild(bm.root);

    // 图片蒙版：开启后本图片图层变成蒙版，用自身透明通道裁剪目标图片
    var alphaOwn = !!L.asMask;
    var bmask = block('图片蒙版', alphaOwn ? '已开启' : '开关');
    bmask.body.appendChild(btnRow([
      {
        label: alphaOwn ? '作为图片蒙版 ✓' : '作为图片蒙版',
        title: '开启后本图层不再直接显示，而是作为蒙版：不透明区域显示目标图片、透明区域隐藏目标图片',
        on: alphaOwn,
        run: function () {
          if (!L.asMask) {
            L.asMask = true;
            if (typeof L.maskInvert !== 'boolean') L.maskInvert = false;
            if (typeof L.maskTargetId !== 'string') L.maskTargetId = '';
          } else {
            L.asMask = false;
          }
          R.invalidate();
        }
      }
    ]));
    if (alphaOwn) {
      var ownSlot = M.slot();
      var ownTarget = M.maskTargetOf(ownSlot, L);
      var targetOpts = [['', '自动：下方最近图片']];
      ((ownSlot && ownSlot.layers) || []).forEach(function (tL) {
        if (tL && tL.type === 'image' && !tL.asMask && tL !== L) {
          targetOpts.push([tL.id, String(tL.name || '图片')]);
        }
      });
      bmask.body.appendChild(selectRow('作用于', targetOpts, L.maskTargetId || '', function (v) {
        L.maskTargetId = v || '';
        R.invalidate();
      }, '默认作用于图层列表里位于它下方最近的图片图层；也可以在这里指定同组的其他图片图层。'));
      bmask.body.appendChild(btnRow([
        {
          label: L.maskInvert ? '反向：只在透明处显示 ✓' : '反向：只在透明处显示',
          title: '开启后只在蒙版透明的地方显示目标图片，不透明处隐藏',
          on: !!L.maskInvert,
          run: function () {
            L.maskInvert = !L.maskInvert;
            R.invalidate();
          }
        }
      ]));
      bmask.body.appendChild(hint(ownTarget
        ? ('当前作用于「' + (ownTarget.name || '图片') + '」：蒙版不透明处显示目标图片、透明处隐藏；像普通图片一样移动 / 缩放 / 旋转此蒙版图层可调整遮挡范围，隐藏此蒙版图层可临时关闭效果。')
        : '下方还没有图片图层可作为作用目标：请把目标图片图层移到本图层下方，或在上方「作用于」中指定目标。'));
    } else {
      var coverMasks = M.maskLayersFor(M.slot(), L);
      bmask.body.appendChild(hint(coverMasks.length
        ? ('当前正被蒙版图层「' + coverMasks.map(function (mL) { return mL.name || '图片'; }).join('、') + '」遮挡。')
        : '开启后本图片图层会变成蒙版：用它的透明通道裁剪目标图片，自己不再直接显示，可像普通图片一样移动 / 缩放 / 旋转来调整遮挡范围。'));
    }
    host.appendChild(bmask.root);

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
      label: '饱和度', min: 0, max: 200, step: 1, value: L.saturate === undefined ? 100 : L.saturate,
      format: function (v) { return Math.round(v) + '%'; },
      get: function () { return L.saturate === undefined ? 100 : L.saturate; },
      onInput: function (v) { L.saturate = v; }
    }));
    bf.body.appendChild(sliderRow({
      label: '色相', min: -180, max: 180, step: 1, value: round(L.hue || 0, 0),
      format: function (v) { return Math.round(v) + '°'; },
      get: function () { return round(L.hue || 0, 0); },
      onInput: function (v) { L.hue = v; }
    }));
    bf.body.appendChild(sliderRow({
      label: '颗粒', min: 0, max: 100, step: 1, value: Math.round(L.grain || 0),
      format: function (v) { return Math.round(v) + '%'; },
      get: function () { return Math.round(L.grain || 0); },
      onInput: function (v) { L.grain = v; }
    }));
    bf.body.appendChild(sliderRow({
      label: '暗角', min: 0, max: 100, step: 1, value: Math.round(L.vignette || 0),
      format: function (v) { return Math.round(v) + '%'; },
      get: function () { return Math.round(L.vignette || 0); },
      onInput: function (v) { L.vignette = v; }
    }));
    bf.body.appendChild(sliderRow({
      label: '圆角', min: 0, max: 120, step: 1, value: Math.round(L.radius || 0),
      format: function (v) { return Math.round(v) + 'px'; },
      get: function () { return Math.round(L.radius || 0); },
      onInput: function (v) { L.radius = v; }
    }));
    bf.body.appendChild(btnRow([{
      label: '重置调整', run: function () {
        L.blur = 0; L.bright = 100; L.contrast = 100; L.saturate = 100;
        L.hue = 0; L.grain = 0; L.vignette = 0; L.radius = 0;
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

  /* ---------- 边框属性 ---------- */
  function borderColorRow(label, hex, onLive) {
    var row = h('div', 'frow');
    row.appendChild(h('label', 'flabel', label));
    var box = h('div', 'inline');
    var initial = parseHex6(hex) || '#ffffff';
    var text = document.createElement('input');
    text.type = 'text';
    text.className = 'text mono';
    text.spellcheck = false;
    text.value = hex;
    var field = makeColorField(initial, {
      onLive: function (v) {
        setColorField(field, v);
        text.value = v;
        onLive(v);
      },
      onCommit: function () { commit(); }
    });
    text.addEventListener('change', function () {
      var v = parseHex6(text.value);
      if (!v) { text.value = field.dataset.color || initial; return; }
      setColorField(field, v);
      text.value = v;
      onLive(v);
      commit();
    });
    box.appendChild(field);
    box.appendChild(text);
    row.appendChild(box);
    return row;
  }

  // 边框 / 衬底的「大小」输入：W / H + 宽高比锁定（边框默认锁定，衬底默认自由）
  function sizeRow(L) {
    function isLocked() {
      if (L.type === 'border') return L.lockRatio !== false;
      return !!L.lockRatio;
    }
    var row = h('div', 'frow');
    row.appendChild(h('label', 'flabel', '大小'));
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
      input.value = round(L[key], 1);
      input.addEventListener('input', function () {
        var v = parseFloat(input.value);
        if (isNaN(v) || v <= 0) return;
        var old = L[key];
        M.beginEdit();
        L[key] = Math.max(8, v);
        if (isLocked() && old > 0) {
          var other = key === 'w' ? 'h' : 'w';
          L[other] = Math.max(8, round(L[other] * (L[key] / old), 1));
          var otherInput = key === 'w' ? hInput : wInput;
          if (otherInput && document.activeElement !== otherInput) {
            otherInput.value = round(L[other], 1);
          }
        }
        schedulePaint();
      });
      input.addEventListener('change', function () {
        commit();
        refreshThumbs();
      });
      wrap.appendChild(tag);
      wrap.appendChild(input);
      return { wrap: wrap, input: input };
    }

    var wBox = makeBox('W', 'w');
    var hBox = makeBox('H', 'h');
    wInput = wBox.input;
    hInput = hBox.input;

    var lockBtn = h('button', 'mini' + (isLocked() ? ' on' : ''), isLocked() ? '锁定' : '自由');
    function syncLockUI() {
      lockBtn.textContent = isLocked() ? '锁定' : '自由';
      lockBtn.classList.toggle('on', isLocked());
      lockBtn.title = isLocked()
        ? '已锁定宽高比：改 W / H 会按比例同步另一边，拖动缩放手柄也保持等比（按住 Shift 临时自由）'
        : '未锁定：改 W / H 各自独立，拖动缩放手柄可分别改变宽高（按住 Shift 临时等比）';
    }
    syncLockUI();
    lockBtn.addEventListener('click', function () {
      M.beginEdit();
      L.lockRatio = !isLocked();
      M.endEdit();
      syncLockUI();
      autosave();
    });

    var box = h('div', 'inline');
    box.appendChild(wBox.wrap);
    box.appendChild(hBox.wrap);
    box.appendChild(lockBtn);
    row.appendChild(box);

    syncers.push(function () {
      if (document.activeElement !== wInput) wInput.value = round(L.w, 1);
      if (document.activeElement !== hInput) hInput.value = round(L.h, 1);
    });
    return row;
  }

  function buildBorderProps(host, L, doc) {
    var b = block('边框');

    // 样式小样：点哪个就用哪个
    var samples = [];
    var grid = h('div', 'bstyles');
    M.BORDER_STYLES.forEach(function (st) {
      var btn = h('button', 'bstyle' + (L.style === st[0] ? ' on' : ''));
      btn.type = 'button';
      btn.title = st[1];
      var cv = document.createElement('canvas');
      btn.appendChild(cv);
      btn.appendChild(h('span', null, st[1]));
      btn.addEventListener('click', function () {
        M.beginEdit();
        L.style = st[0];
        M.endEdit();
        R.hideSelection = true;   // 切换样式时隐藏选中框与操作点，方便直接看边框效果
        refreshLayers();
        refreshThumbs();
        refreshProps();
        R.paint();
        autosave();
      });
      grid.appendChild(btn);
      samples.push({ cv: cv, style: st[0] });
    });
    function redrawSamples() {
      samples.forEach(function (s) { R.drawBorderSample(s.cv, s.style, L.hex, L.hex2); });
    }
    redrawSamples();
    b.body.appendChild(grid);

    b.body.appendChild(btnRow([
      { label: '矩形', on: L.shape === 'rect', run: function () { L.shape = 'rect'; } },
      { label: '圆角', on: L.shape === 'round', run: function () { L.shape = 'round'; } },
      { label: '圆形', on: L.shape === 'circle', run: function () { L.shape = 'circle'; } }
    ]));

    if (L.shape === 'round') {
      b.body.appendChild(sliderRow({
        label: '圆角',
        min: 0, max: 80, step: 1,
        value: Math.min(80, Math.round(L.radius || 0)),
        format: function (v) { return Math.round(v) + 'px'; },
        get: function () { return Math.round(L.radius || 0); },
        onInput: function (v) { L.radius = v; }
      }));
    }

    b.body.appendChild(sliderRow({
      label: '粗细',
      min: 1, max: 30, step: 1,
      value: L.thick,
      format: function (v) { return Math.round(v) + 'px'; },
      get: function () { return L.thick; },
      onInput: function (v) {
        // 处于「贴合图标」状态时，改粗细会保持内缘仍贴住图标并向外扩展
        var wasFit = M.borderFitsIcon(L, doc);
        L.thick = v;
        if (wasFit) {
          var fitIc = (M.GUIDES[doc.tplId] || M.GUIDES.achievement).icon;
          L.x = fitIc.x + fitIc.w / 2;
          L.y = fitIc.y + fitIc.h / 2;
          L.w = fitIc.w + v;
          L.h = fitIc.h + v;
        }
      }
    }));

    b.body.appendChild(sliderRow({
      label: '光晕',
      min: 0, max: 40, step: 1,
      value: L.glow,
      format: function (v) { return Math.round(v) + 'px'; },
      get: function () { return L.glow; },
      onInput: function (v) { L.glow = v; }
    }));

    b.body.appendChild(borderColorRow('主色', L.hex, function (v) {
      M.beginEdit();
      L.hex = v;
      R.hideSelection = true;   // 改颜色时隐藏画布上的操作点，方便直接看颜色变化
      redrawSamples();
      schedulePaint();
    }));

    var sw = h('div', 'swatches border-swatches');
    M.BORDER_COLORS.forEach(function (t) {
      var s = h('div', 'swatch');
      s.style.background = t.hex;
      s.title = t.name + ' 边框';
      s.addEventListener('click', function () {
        M.beginEdit();
        L.hex = t.hex;
        M.endEdit();
        R.hideSelection = true;   // 切换预设颜色时隐藏操作点，方便直接看颜色变化
        refreshProps();
        refreshThumbs();
        R.paint();
        autosave();
      });
      sw.appendChild(s);
    });
    b.body.appendChild(sw);

    b.body.appendChild(borderColorRow('辅色', L.hex2, function (v) {
      M.beginEdit();
      L.hex2 = v;
      R.hideSelection = true;   // 改颜色时隐藏画布上的操作点，方便直接看颜色变化
      redrawSamples();
      schedulePaint();
    }));
    b.body.appendChild(palettePickRow(L));

    b.body.appendChild(labelRow('位置', [
      numberFieldSmall(L, 'x', 'X'),
      numberFieldSmall(L, 'y', 'Y')
    ]));
    b.body.appendChild(sizeRow(L));

    b.body.appendChild(btnRow([
      {
        label: '贴合图标', title: '边框内缘贴住图标参考位并居中，按当前粗细自动设定大小；导出背景时会自动向内补画 2px，覆盖各系统缩放的取整偏移、防漏光', run: function () {
          M.fitBorderToIcon(L, doc);
        }
      },
      {
        label: '居中图标', title: '只把边框移到图标中心，不改动当前大小（调整大小后用来重新对齐）', run: function () {
          M.centerBorderOnIcon(L, doc);
        }
      }
    ]));

    b.body.appendChild(hint('主色决定边框颜色（虹彩 / 极光 / 幻彩 / 霞光以主色为基色展开多色渐变），辅色用于双线 / 渐变 / 霓虹 / 流光 / 幻彩 / 霞光等装饰。在画布上点边框线即可选中，拖动四角或边中点可调整大小；改完大小后点「居中图标」重新对齐。贴合图标的边框在导出背景时会自动向内补画 2px（藏在图标下方），覆盖 100%~200% 系统缩放的取整偏移，避免实机漏光。'));
    host.appendChild(b.root);
  }

  /* ---------- 线条属性 ---------- */
  function buildLineProps(host, L, doc) {
    var b = block('线条');

    var samples = [];
    var grid = h('div', 'bstyles');
    M.LINE_STYLES.forEach(function (st) {
      var btn = h('button', 'bstyle' + (L.style === st[0] ? ' on' : ''));
      btn.type = 'button';
      btn.title = st[1];
      var cv = document.createElement('canvas');
      btn.appendChild(cv);
      btn.appendChild(h('span', null, st[1]));
      btn.addEventListener('click', function () {
        M.beginEdit();
        L.style = st[0];
        M.endEdit();
        R.hideSelection = true;   // 切换样式时隐藏画布上的操作点，方便直接看效果
        refreshLayers();
        refreshThumbs();
        refreshProps();
        R.paint();
        autosave();
      });
      grid.appendChild(btn);
      samples.push({ cv: cv, style: st[0] });
    });
    function redrawSamples() {
      samples.forEach(function (s) { R.drawLineSample(s.cv, s.style, L.hex, L.hex2); });
    }
    redrawSamples();
    b.body.appendChild(grid);

    // 一键放到各行文字下方（通知标题 / 成就标题 / 成就描述 …）
    var g = M.GUIDES[doc.tplId] || M.GUIDES.achievement;
    var rowBtns = g.rows.map(function (row, idx) {
      return {
        label: row.label + '下',
        title: '把线条放到「' + row.label + '」下方并左对齐',
        run: function () { M.fitLineToRow(L, doc, idx); }
      };
    });
    b.body.appendChild(btnRow(rowBtns));

    b.body.appendChild(sliderRow({
      label: '长度',
      min: 20, max: 1400, step: 1,
      value: Math.round(L.w),
      format: function (v) { return Math.round(v) + 'px'; },
      get: function () { return Math.round(L.w); },
      onInput: function (v) {
        // 改变长度时左端固定，从右侧拉长 / 缩短
        var oldW = Math.max(8, Number(L.w) || 0);
        var left = L.x - oldW / 2;
        var nw = Math.max(20, v);
        L.w = nw;
        L.x = left + nw / 2;
      }
    }));

    b.body.appendChild(sliderRow({
      label: '粗细',
      min: 1, max: 20, step: 1,
      value: L.thick,
      format: function (v) { return Math.round(v) + 'px'; },
      get: function () { return L.thick; },
      onInput: function (v) { L.thick = v; }
    }));

    b.body.appendChild(sliderRow({
      label: '光晕',
      min: 0, max: 40, step: 1,
      value: L.glow,
      format: function (v) { return Math.round(v) + 'px'; },
      get: function () { return L.glow; },
      onInput: function (v) { L.glow = v; }
    }));

    b.body.appendChild(borderColorRow('主色', L.hex, function (v) {
      M.beginEdit();
      L.hex = v;
      redrawSamples();
      schedulePaint();
    }));

    var sw = h('div', 'swatches border-swatches');
    M.BORDER_COLORS.forEach(function (t) {
      var s = h('div', 'swatch');
      s.style.background = t.hex;
      s.title = t.name + ' 线条';
      s.addEventListener('click', function () {
        M.beginEdit();
        L.hex = t.hex;
        M.endEdit();
        refreshProps();
        refreshThumbs();
        R.paint();
        autosave();
      });
      sw.appendChild(s);
    });
    b.body.appendChild(sw);

    b.body.appendChild(borderColorRow('辅色', L.hex2, function (v) {
      M.beginEdit();
      L.hex2 = v;
      redrawSamples();
      schedulePaint();
    }));
    b.body.appendChild(palettePickRow(L));

    b.body.appendChild(labelRow('位置', [
      numberFieldSmall(L, 'x', 'X'),
      numberFieldSmall(L, 'y', 'Y')
    ]));

    b.body.appendChild(hint('在画布上点线条即可选中，拖动两端方块手柄可拉长 / 缩短（带贴边吸附）；「长度」滑块固定左端、从右侧拉长 / 缩短。主色是线条颜色（虹彩以主色为起始色相展开），辅色用于双线 / 渐变 / 霓虹 / 端饰 / 光尘 / 萤火等装饰。'));
    host.appendChild(b.root);
  }

  /* ---------- 衬底属性 ---------- */
  function buildBackdropProps(host, L, doc) {
    var b = block('衬底');

    var samples = [];
    var grid = h('div', 'bstyles');
    M.BACKDROP_STYLES.forEach(function (st) {
      var btn = h('button', 'bstyle' + (L.style === st[0] ? ' on' : ''));
      btn.type = 'button';
      btn.title = st[1];
      var cv = document.createElement('canvas');
      btn.appendChild(cv);
      btn.appendChild(h('span', null, st[1]));
      btn.addEventListener('click', function () {
        M.beginEdit();
        L.style = st[0];
        M.endEdit();
        R.hideSelection = true;
        refreshLayers();
        refreshThumbs();
        refreshProps();
        R.paint();
        autosave();
      });
      grid.appendChild(btn);
      samples.push({ cv: cv, style: st[0] });
    });
    function redrawSamples() {
      samples.forEach(function (s) { R.drawBackdropSample(s.cv, s.style, L.hex, L.a); });
    }
    redrawSamples();
    b.body.appendChild(grid);

    // 一键放到某一行文字背后
    var g = M.GUIDES[doc.tplId] || M.GUIDES.achievement;
    var rowBtns = g.rows.map(function (row, idx) {
      return {
        label: row.label + '后',
        title: '把衬底对齐到「' + row.label + '」的文字区域背后',
        run: function () { M.fitBackdropToRow(L, doc, idx); }
      };
    });
    b.body.appendChild(btnRow(rowBtns));

    b.body.appendChild(sliderRow({
      label: '长度',
      min: 20, max: 1400, step: 1,
      value: Math.round(L.w),
      format: function (v) { return Math.round(v) + 'px'; },
      get: function () { return Math.round(L.w); },
      onInput: function (v) {
        // 改变宽度时左缘固定，从右侧拉长 / 缩短
        var oldW = Math.max(4, Number(L.w) || 0);
        var left = L.x - oldW / 2;
        var nw = Math.max(20, v);
        L.w = nw;
        L.x = left + nw / 2;
      }
    }));

    b.body.appendChild(sliderRow({
      label: '浓度',
      min: 0, max: 100, step: 1,
      value: Math.round(L.a * 100),
      format: function (v) { return Math.round(v) + '%'; },
      get: function () { return Math.round(L.a * 100); },
      onInput: function (v) { L.a = v / 100; }
    }));

    b.body.appendChild(sliderRow({
      label: L.style === 'cut' ? '切角' : (L.style === 'slant' ? '倾斜' : '圆角'),
      min: 0, max: 80, step: 1,
      value: Math.round(L.radius || 0),
      format: function (v) { return Math.round(v) + 'px'; },
      get: function () { return Math.round(L.radius || 0); },
      onInput: function (v) { L.radius = v; }
    }));

    if (L.style === 'glass' || L.style === 'soft') {
      b.body.appendChild(sliderRow({
        label: '模糊',
        min: 0, max: 40, step: 1,
        value: Math.round(L.blur || 0),
        format: function (v) { return Math.round(v) + 'px'; },
        get: function () { return Math.round(L.blur || 0); },
        onInput: function (v) { L.blur = v; }
      }));
    }

    b.body.appendChild(borderColorRow('底色', L.hex, function (v) {
      M.beginEdit();
      L.hex = v;
      redrawSamples();
      schedulePaint();
    }));

    var sw = h('div', 'swatches border-swatches');
    M.BACKDROP_COLORS.forEach(function (t) {
      var s = h('div', 'swatch');
      s.style.background = t.hex;
      s.title = t.name + ' 衬底';
      s.addEventListener('click', function () {
        M.beginEdit();
        L.hex = t.hex;
        M.endEdit();
        refreshProps();
        refreshThumbs();
        R.paint();
        autosave();
      });
      sw.appendChild(s);
    });
    b.body.appendChild(sw);

    b.body.appendChild(labelRow('位置', [
      numberFieldSmall(L, 'x', 'X'),
      numberFieldSmall(L, 'y', 'Y')
    ]));
    b.body.appendChild(sizeRow(L));

    b.body.appendChild(hint('衬底放在文字背后，用来压暗浅色背景区域，保证程序固定的白色文字清晰可读。「切角 / 斜切」用「切角 / 倾斜」滑块控制幅度，「描边」会绘制外圈亮边。「长度」滑块固定左缘、从右侧拉长 / 缩短。「后」开头的按钮把衬底对齐到对应文字行背后（左边缘对齐默认位置、垂直居中，不改变当前大小）；在画布上点底板即可选中、拖动移动，四角 / 边中点可调整大小。'));
    host.appendChild(b.root);
  }

  /* ---------- 从当前图片提取主色 / 辅色（用于一键配色） ---------- */
  function extractSlotPalette() {
    var slot = M.slot();
    var doc = M.canvasDoc(slot, M.doc());
    var w = 48;
    var h = Math.max(1, Math.round((48 * doc.h) / doc.w));
    var cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    var c = cv.getContext('2d');
    c.fillStyle = (slot && slot.bg) || doc.bg || '#0a0b0f';
    c.fillRect(0, 0, w, h);
    // 取最底部的一张可见图片作为取色来源，避免被已加上的装饰色干扰
    if (slot && slot.layers) {
      for (var i = 0; i < slot.layers.length; i++) {
        var l = slot.layers[i];
        if (l.type !== 'image' || !l.visible) continue;
        var rec = M.imgOf(l.srcId);
        if (!rec || !rec.el) continue;
        var s = Math.max(w / rec.w, h / rec.h);
        var dw = rec.w * s;
        var dh = rec.h * s;
        c.drawImage(rec.el, (w - dw) / 2, (h - dh) / 2, dw, dh);
        break;
      }
    }
    var binsW = [];
    var binsS = [];
    var binsV = [];
    var bi;
    for (bi = 0; bi < 24; bi++) { binsW[bi] = 0; binsS[bi] = 0; binsV[bi] = 0; }
    try {
      var data = c.getImageData(0, 0, w, h).data;
      for (var p = 0; p < data.length; p += 16) {
        var hsv = rgbToHsv(data[p], data[p + 1], data[p + 2]);
        if (hsv.v < 0.12 || hsv.s < 0.12) continue;
        var idx = Math.floor(hsv.h / 15) % 24;
        var wt = hsv.s * hsv.v;
        binsW[idx] += wt;
        binsS[idx] += hsv.s * wt;
        binsV[idx] += hsv.v * wt;
      }
    } catch (e) { /* 忽略取色失败 */ }
    var best = -1;
    for (bi = 0; bi < 24; bi++) {
      if (binsW[bi] > 0 && (best < 0 || binsW[bi] > binsW[best])) best = bi;
    }
    if (best < 0) {
      return { main: M.borderDefaultHex(), accent: '#ffffff' };
    }
    var avgS = binsS[best] / binsW[best];
    var avgV = binsV[best] / binsW[best];
    var mainHue = best * 15 + 7.5;
    var main = hsvToHex(mainHue, clamp(avgS * 0.9 + 0.18, 0.5, 0.92), clamp(avgV * 0.85 + 0.28, 0.68, 0.97));
    var accent = hsvToHex(mainHue + 42, clamp(avgS * 0.7, 0.25, 0.7), clamp(avgV * 0.85 + 0.2, 0.72, 1));
    return { main: main, accent: accent };
  }

  function palettePickRow(L) {
    return btnRow([{
      label: '图片取色',
      title: '从当前图片提取主色与辅色，应用到主色 / 辅色（可撤销）',
      run: function () {
        var pal = extractSlotPalette();
        L.hex = pal.main;
        if (Object.prototype.hasOwnProperty.call(L, 'hex2')) L.hex2 = pal.accent;
        toast('已按当前图片主色配色');
      }
    }]);
  }

  function addBorderColorSwatches(host, L, redrawSamples) {
    var sw = h('div', 'swatches border-swatches');
    M.BORDER_COLORS.forEach(function (t) {
      var s = h('div', 'swatch');
      s.style.background = t.hex;
      s.title = t.name;
      s.addEventListener('click', function () {
        M.beginEdit();
        L.hex = t.hex;
        M.endEdit();
        R.hideSelection = true;
        if (redrawSamples) redrawSamples();
        refreshProps();
        refreshThumbs();
        R.paint();
        autosave();
      });
      sw.appendChild(s);
    });
    host.appendChild(sw);
  }

  /* ---------- 装饰属性 ---------- */
  function buildDecoProps(host, L, doc) {
    var b = block('装饰');
    var isCustom = L.style === 'custom';
    if (isCustom) M.ensureDecoCustom(L);
    decoCustomSummaryUpdater = null;
    var samples = [];
    var grid = h('div', 'bstyles');
    M.DECO_STYLES.forEach(function (st) {
      var btn = h('button', 'bstyle' + (L.style === st[0] ? ' on' : ''));
      btn.type = 'button';
      btn.title = st[1];
      var cv = document.createElement('canvas');
      btn.appendChild(cv);
      btn.appendChild(h('span', null, st[1]));
      btn.addEventListener('click', function () {
        M.beginEdit();
        L.style = st[0];
        if (st[0] === 'custom') M.ensureDecoCustom(L);
        M.endEdit();
        R.hideSelection = true;
        refreshLayers();
        refreshThumbs();
        refreshProps();
        R.paint();
        autosave();
        if (st[0] === 'custom' && customRoleCount(L) === 0) openCustomFrameModal(L);
      });
      grid.appendChild(btn);
      samples.push({ cv: cv, style: st[0] });
    });
    function redrawSamples() {
      samples.forEach(function (s) { R.drawDecoSample(s.cv, s.style, L.hex, L.hex2); });
    }
    redrawSamples();
    b.body.appendChild(grid);

    if (L.style !== 'gem' && L.style !== 'chamfer' && L.style !== 'crest') {
      var cornerState = M.decoCornerState(L.corners);
      var cornerDefs = [
        { label: '左上', title: '开启 / 关闭左上角角饰' },
        { label: '右上', title: '开启 / 关闭右上角角饰' },
        { label: '左下', title: '开启 / 关闭左下角角饰' },
        { label: '右下', title: '开启 / 关闭右下角角饰' }
      ];
      var cornerItems = [];
      for (var cdi = 0; cdi < cornerDefs.length; cdi++) {
        cornerItems.push((function (idx) {
          return {
            label: cornerDefs[idx].label,
            title: cornerDefs[idx].title,
            on: cornerState[idx] === 1,
            run: function () {
              var st = M.decoCornerState(L.corners);
              st[idx] = st[idx] ? 0 : 1;
              L.corners = st.join('');
            }
          };
        })(cdi));
      }
      b.body.appendChild(btnRow(cornerItems));
    }

    // 圆角适配：通知窗口四角为圆角，边距为 0 附近时自动内收并沿圆角绘制（自定义素材边框不适用）
    if (!isCustom) {
      var roundCb = document.createElement('input');
      roundCb.type = 'checkbox';
      roundCb.id = 'decoRoundCb';
      roundCb.checked = L.round !== false;
      roundCb.addEventListener('change', function () {
        M.beginEdit();
        L.round = roundCb.checked;
        M.endEdit();
        R.hideSelection = true;
        schedulePaint();
        autosave();
      });
      var roundTip = '通知窗口四角为圆角（20px）。开启后，当边距接近 0 时，装饰框线会自动内收并按窗口圆角走线，角饰也会避开圆角，避免被窗口裁掉；关闭后按直角铺满';
      roundCb.title = roundTip;
      var roundRow = h('label', 'check');
      roundRow.title = roundTip;
      roundRow.appendChild(roundCb);
      var roundTipSpan = h('span', null, '圆角适配');
      roundTipSpan.title = roundTip;
      roundRow.appendChild(roundTipSpan);
      b.body.appendChild(roundRow);
    }

    if (isCustom) {
      var custom = M.ensureDecoCustom(L);
      var editWrap = h('div', 'cf-edit-row');
      var editBtn = h('button', 'mini primary', '编辑 / 导入素材…');
      editBtn.type = 'button';
      editBtn.title = '打开素材面板：为四角、四边和可选中饰指定 SVG / 图片链接或上传本地图片';
      editBtn.addEventListener('click', function () { openCustomFrameModal(L); });
      editWrap.appendChild(editBtn);
      var customSummaryEl = h('span', 'hint', customRoleSummary(L));
      editWrap.appendChild(customSummaryEl);
      b.body.appendChild(editWrap);
      decoCustomSummaryUpdater = function () { customSummaryEl.textContent = customRoleSummary(L); };

      b.body.appendChild(sliderRow({
        label: '角饰大小', min: 16, max: 220, step: 1,
        value: Math.round(custom.cornerSize),
        format: function (v) { return Math.round(v) + 'px'; },
        get: function () { return Math.round(M.ensureDecoCustom(L).cornerSize); },
        onInput: function (v) { M.ensureDecoCustom(L).cornerSize = v; }
      }));
      b.body.appendChild(sliderRow({
        label: '边纹粗细', min: 2, max: 60, step: 1,
        value: Math.round(custom.edgeThickness),
        format: function (v) { return Math.round(v) + 'px'; },
        get: function () { return Math.round(M.ensureDecoCustom(L).edgeThickness); },
        onInput: function (v) { M.ensureDecoCustom(L).edgeThickness = v; }
      }));
      b.body.appendChild(sliderRow({
        label: '中饰大小', min: 10, max: 160, step: 1,
        value: Math.round(custom.centerSize),
        format: function (v) { return Math.round(v) + 'px'; },
        get: function () { return Math.round(M.ensureDecoCustom(L).centerSize); },
        onInput: function (v) { M.ensureDecoCustom(L).centerSize = v; }
      }));
      b.body.appendChild(sliderRow({
        label: '边距', min: 0, max: 120, step: 1,
        value: L.inset === undefined ? 12 : L.inset,
        format: function (v) { return Math.round(v) + 'px'; },
        get: function () { return L.inset === undefined ? 12 : L.inset; },
        onInput: function (v) { L.inset = v; }
      }));
      b.body.appendChild(hint('「自定义素材」可手动为四角、四边及可选中饰指定 SVG / 图片链接或上传本地图片，素材保存在工程图片库中。四个角可独立开关；「四边中线」可在四边正中生成直线来衔接角饰线条；「边距」控制离边缘距离，自定义素材不参与圆角适配。'));
    } else {
      b.body.appendChild(sliderRow({
        label: '粗细', min: 1, max: 16, step: 1,
        value: L.thick,
        format: function (v) { return Math.round(v) + 'px'; },
        get: function () { return L.thick; },
        onInput: function (v) { L.thick = v; }
      }));
      b.body.appendChild(sliderRow({
        label: '角饰', min: 8, max: 120, step: 1,
        value: L.size === undefined ? 42 : L.size,
        format: function (v) { return Math.round(v) + 'px'; },
        get: function () { return L.size === undefined ? 42 : L.size; },
        onInput: function (v) { L.size = v; }
      }));
      b.body.appendChild(sliderRow({
        label: '边距', min: 0, max: 80, step: 1,
        value: L.inset === undefined ? 12 : L.inset,
        format: function (v) { return Math.round(v) + 'px'; },
        get: function () { return L.inset === undefined ? 12 : L.inset; },
        onInput: function (v) { L.inset = v; }
      }));
      b.body.appendChild(sliderRow({
        label: '光晕', min: 0, max: 40, step: 1,
        value: L.glow === undefined ? 6 : L.glow,
        format: function (v) { return Math.round(v) + 'px'; },
        get: function () { return L.glow === undefined ? 6 : L.glow; },
        onInput: function (v) { L.glow = v; }
      }));

      b.body.appendChild(borderColorRow('主色', L.hex, function (v) {
        M.beginEdit();
        L.hex = v;
        R.hideSelection = true;
        redrawSamples();
        schedulePaint();
      }));
      addBorderColorSwatches(b.body, L, redrawSamples);
      b.body.appendChild(borderColorRow('辅色', L.hex2, function (v) {
        M.beginEdit();
        L.hex2 = v;
        R.hideSelection = true;
        redrawSamples();
        schedulePaint();
      }));
      b.body.appendChild(palettePickRow(L));
      b.body.appendChild(hint('装饰沿背景四周绘制边框纹样，位于背景之上、文字与图标之下，不影响中间内容。共 21 种：双线框、卷草角、藤蔓花边、放射角、菱纹中饰、徽章中饰、切角框、全周花边、回纹结、流光边、丝带边、樱花 / 枝叶 / 竹影 / 祥云、盘龙、星芒 / 月牙 / 雪花 / 水晶，以及「自定义素材」等。「左上 / 右上 / 左下 / 右下」四个角可独立开关角饰；「边距」控制离边缘距离，「角饰」控制花纹大小。'));
    }
    host.appendChild(b.root);
  }

  /* ---------- 氛围装饰属性 ---------- */
  function buildAtmosProps(host, L, doc) {
    var b = block('氛围装饰');
    if (typeof L.x !== 'number') L.x = 0;
    if (typeof L.y !== 'number') L.y = 0;
    var samples = [];
    var grid = h('div', 'bstyles');
    M.ATMOS_STYLES.forEach(function (st) {
      var btn = h('button', 'bstyle' + (L.style === st[0] ? ' on' : ''));
      btn.type = 'button';
      btn.title = st[1];
      var cv = document.createElement('canvas');
      btn.appendChild(cv);
      btn.appendChild(h('span', null, st[1]));
      btn.addEventListener('click', function () {
        M.beginEdit();
        L.style = st[0];
        // 光雨默认角度改成正数（78°），避免沿用氛围图层默认的 -32°
        if (st[0] === 'rain' && (L.angle === undefined || Number(L.angle) === -32)) L.angle = 78;
        M.endEdit();
        R.hideSelection = true;
        refreshLayers();
        refreshThumbs();
        refreshProps();
        R.paint();
        autosave();
      });
      grid.appendChild(btn);
      samples.push({ cv: cv, style: st[0] });
    });
    function redrawSamples() {
      samples.forEach(function (s) { R.drawAtmosSample(s.cv, s.style, L.hex, L.hex2); });
    }
    redrawSamples();
    b.body.appendChild(grid);

    b.body.appendChild(sliderRow({
      label: '密度', min: 0, max: 100, step: 1,
      value: Math.round(L.density === undefined ? 55 : L.density),
      format: function (v) { return Math.round(v) + '%'; },
      get: function () { return Math.round(L.density === undefined ? 55 : L.density); },
      onInput: function (v) { L.density = v; }
    }));
    b.body.appendChild(sliderRow({
      label: '大小', min: 0, max: 100, step: 1,
      value: Math.round(L.size === undefined ? 50 : L.size),
      format: function (v) { return Math.round(v) + '%'; },
      get: function () { return Math.round(L.size === undefined ? 50 : L.size); },
      onInput: function (v) { L.size = v; }
    }));
    if (L.style === 'beam' || L.style === 'streaks' || L.style === 'rain') {
      var defAng = L.style === 'rain' ? 78 : -32;
      b.body.appendChild(sliderRow({
        label: '角度', min: -90, max: 90, step: 1,
        value: Math.round(L.angle === undefined ? defAng : L.angle),
        format: function (v) { return Math.round(v) + '°'; },
        get: function () { return Math.round(L.angle === undefined ? defAng : L.angle); },
        onInput: function (v) { L.angle = v; }
      }));
    }
    b.body.appendChild(labelRow('位置', [
      numberFieldSmall(L, 'x', 'X'),
      numberFieldSmall(L, 'y', 'Y')
    ]));
    if (L.style !== 'vignette') {
      b.body.appendChild(borderColorRow('主色', L.hex, function (v) {
        M.beginEdit();
        L.hex = v;
        redrawSamples();
        schedulePaint();
      }));
      addBorderColorSwatches(b.body, L, redrawSamples);
      b.body.appendChild(borderColorRow('辅色', L.hex2, function (v) {
        M.beginEdit();
        L.hex2 = v;
        redrawSamples();
        schedulePaint();
      }));
      b.body.appendChild(palettePickRow(L));
    }
    b.body.appendChild(btnRow([{
      label: '换一组分布',
      title: '重新随机生成当前氛围样式的分布（可撤销）',
      run: function () {
        L.seed = (((Number(L.seed) || 1) + 7919) * 2654435761) >>> 0;
      }
    }, {
      label: '归中',
      title: '把氛围的位置偏移恢复为 0（画布居中）',
      run: function () {
        L.x = 0;
        L.y = 0;
      }
    }]));
    if (L.style === 'vignette') {
      b.body.appendChild(hint('暗角：四周逐渐压暗，突出中间的通知文字与图标。密度控制压暗强度，大小控制暗角收拢范围。'));
    } else if (L.style === 'grid') {
      b.body.appendChild(hint('光格：在画面上铺一层细线网格与交点光点。密度控制网格疏密，大小控制线宽。'));
    } else if (L.style === 'streaks') {
      b.body.appendChild(hint('星轨：沿角度斜向划过的流星线条。密度控制数量，大小控制长度与粗细，角度控制方向。'));
    } else if (L.style === 'rain') {
      b.body.appendChild(hint('光雨：斜向飘落的发光雨丝。密度控制数量，大小控制长度与粗细，角度控制方向。'));
    } else if (L.style === 'bubbles') {
      b.body.appendChild(hint('气泡：带高光边缘的半透明漂浮气泡。密度控制数量，大小控制气泡半径。'));
    } else if (L.style === 'petals') {
      b.body.appendChild(hint('花雨：旋转飘落的花瓣。密度控制数量，大小控制花瓣大小。'));
    } else if (L.style === 'lightning') {
      b.body.appendChild(hint('闪电：带分支的发光折线闪电。密度控制闪电数量，大小控制粗细与光晕。'));
    } else if (L.style === 'snowfall') {
      b.body.appendChild(hint('飘雪：柔和发光雪点与少量六角雪花。密度控制数量，大小控制雪花大小。'));
    } else if (L.style === 'lens') {
      b.body.appendChild(hint('镜头光晕：主光斑 + 横向光芒 + 一串半透明鬼影圆。密度控制鬼影数量（密度为 0 时隐藏鬼影圆），大小控制光晕范围。'));
    } else if (L.style === 'fireflies') {
      b.body.appendChild(hint('萤火：带柔和大光晕的明亮萤火点。密度控制数量，大小控制光点与光晕范围。'));
    } else if (L.style === 'caustics') {
      b.body.appendChild(hint('水光：起伏流动的水纹光带与细碎反光点。密度控制水纹与反光数量，大小控制起伏幅度与线粗。'));
    } else {
      b.body.appendChild(hint('氛围装饰铺满整张画布，适合叠在底图上增加质感。光斑 = 柔和圆形散景；星尘 = 细小星点；光带 = 斜向光束；柔光 = 大块色雾；光格 = 科技网格；光环 = 同心圆环；星轨 = 斜向流星；极光 = 流动光幕；星云 = 彩色云雾；飘雪 = 飘落雪点与六角雪花；光雨 = 发光雨丝；气泡 = 透明气泡；花雨 = 飘落花瓣；闪电 = 发光闪电；镜头光晕 = 光斑鬼影；萤火 = 发光萤火；水光 = 水纹光带。可配合「图片取色」自动配色，也可在画布右侧用不透明度控制强弱。'));
    }
    b.body.appendChild(hint('位置为偏移量：选中氛围图层后可直接在画布上拖动，或用方向键微调；「归中」恢复居中。'));
    host.appendChild(b.root);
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
        refreshProps();
        return;
      }
      M.beginEdit(maskBrush.mode === 'keep' ? '蒙版恢复补刷' : '蒙版擦除补刷');
      applyMaskBrushAt(mbL, p, maskBrush.mode);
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
      refreshProps();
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
      refreshProps();
      R.paint();
    }
  }

  /* 可吸附的其他图层框（用于对齐与等距计算） */
  function snapBoxes(exclude) {
    var ex = Array.isArray(exclude) ? exclude : (exclude ? [exclude] : []);
    var out = [];
    var slot = M.slot();
    if (!slot) return out;
    for (var i = 0; i < slot.layers.length; i++) {
      var o = slot.layers[i];
      if (ex.indexOf(o) >= 0 || !o.visible || o.asMask) continue;
      if (o.type !== 'image' && o.type !== 'border' && o.type !== 'backdrop' && o.type !== 'text') continue;
      var b = R.layerBBox(o);
      if (b) out.push({ x: b.x, y: b.y, w: b.w, h: b.h });
    }
    return out;
  }

  /* 吸附参考线集合：画布四边 / 中线 + 其他图层边缘 + 通知参考位（图标 / 文字框） */
  function snapTargets(doc, exclude) {
    var vT = [0, doc.w / 2, doc.w];
    var hT = [0, doc.h / 2, doc.h];
    var boxes = snapBoxes(exclude);
    for (var i = 0; i < boxes.length; i++) {
      var b = boxes[i];
      vT.push(b.x, b.x + b.w / 2, b.x + b.w);
      hT.push(b.y, b.y + b.h / 2, b.y + b.h);
    }
    if (M.state.view.guides) {
      var g = M.GUIDES && M.GUIDES[doc.tplId || M.state.templateId];
      if (g) {
        if (g.icon) {
          var ic = g.icon;
          vT.push(ic.x, ic.x + ic.w / 2, ic.x + ic.w);
          hT.push(ic.y, ic.y + ic.h / 2, ic.y + ic.h);
        }
        for (var ri = 0; ri < (g.rows || []).length; ri++) {
          var r = g.rows[ri];
          vT.push(r.x, r.x + r.w / 2, r.x + r.w);
          hT.push(r.y, r.y + r.h / 2, r.y + r.h);
        }
      }
    }
    return { v: vT, h: hT, boxes: boxes };
  }

  /* 贴边吸附：画布四边 / 画布中线 / 其他图层边 / 参考位，阈值 7 屏幕像素；两侧等距居中时也会吸附 */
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
      // 两侧等距：与左右最近的两个图层保持相同间距（水平居中）
      if (!vHit && tg.boxes.length >= 2) {
        var xl = bb.x, xr = bb.x + bb.w;
        var bestL = null, bestR = null;
        for (var bi = 0; bi < tg.boxes.length; bi++) {
          var bx = tg.boxes[bi];
          if (bx.x + bx.w <= xl + 0.01) {
            if (!bestL || bx.x + bx.w > bestL.x + bestL.w) bestL = bx;
          } else if (bx.x >= xr - 0.01) {
            if (!bestR || bx.x < bestR.x) bestR = bx;
          }
        }
        if (bestL && bestR) {
          // 左侧图层右边缘与右侧图层左边缘的中点 = 拖动图层中心时，两侧间距相等
          var wantX = ((bestL.x + bestL.w) + bestR.x) / 2;
          var egX = wantX - L.x;
          if (Math.abs(egX) <= tol) vHit = { d: egX, lines: [bestL.x + bestL.w, bestR.x] };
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
      // 两侧等距：与上下最近的两个图层保持相同间距（垂直居中）
      if (!hHit && tg.boxes.length >= 2) {
        var yt = bb.y, yb = bb.y + bb.h;
        var bestT = null, bestB = null;
        for (var bj = 0; bj < tg.boxes.length; bj++) {
          var by = tg.boxes[bj];
          if (by.y + by.h <= yt + 0.01) {
            if (!bestT || by.y + by.h > bestT.y + bestT.h) bestT = by;
          } else if (by.y >= yb - 0.01) {
            if (!bestB || by.y < bestB.y) bestB = by;
          }
        }
        if (bestT && bestB) {
          // 上方图层下边缘与下方图层上边缘的中点 = 拖动图层中心时，上下间距相等
          var wantY = ((bestT.y + bestT.h) + bestB.y) / 2;
          var egY = wantY - L.y;
          if (Math.abs(egY) <= tol) hHit = { d: egY, lines: [bestT.y + bestT.h, bestB.y] };
        }
      }
      if (hHit) L.y += hHit.d;
    }

    M.state.snap = vHit || hHit
      ? {
        v: vHit ? (vHit.lines || [vHit.line]) : [],
        h: hHit ? (hHit.lines || [hHit.line]) : []
      }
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
      if (applyMaskBrushAt(L, p, maskBrush.mode)) {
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
      if (e.altKey) M.state.snap = null;
      else applySnap(L, M.activeCanvas(), lockY ? 'x' : lockX ? 'y' : 'both');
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
        : aspectLock;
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

      // 缩放时的贴边吸附：让正在拖动的那条边对齐参考线（仅未旋转图层；按住 Alt 临时关闭）
      M.state.snap = null;
      if (!drag.rot && !e.altKey) {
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
      var tolL = 7 / (M.state.view.scale || 1);
      var bestL = null;
      if (!e.altKey) {
        var tgL = snapTargets(M.activeCanvas(), L);
        for (var sl = 0; sl < tgL.v.length; sl++) {
          var dlL = tgL.v[sl] - pxL;
          if (Math.abs(dlL) <= tolL && (!bestL || Math.abs(dlL) < Math.abs(bestL.d))) {
            bestL = { line: tgL.v[sl], d: dlL };
          }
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
      var snapM = e.altKey ? { dx: dxM, dy: dyM } : snapGroupMove(drag, dxM, dyM, axisM);
      if (e.altKey) M.state.snap = null;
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
      var snapMS = e.altKey ? { w: mNewW, h: mNewH } : snapGroupScale(drag, mNewW, mNewH, proportionalM, md);
      if (e.altKey) M.state.snap = null;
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
    var bigImported = '';

    list.forEach(function (file, idx) {
      chain = chain.then(function () {
        return M.addImageFromFile(file);
      }).then(function (rec) {
        if ((rec.w || 0) * (rec.h || 0) > 24000000) {
          bigImported = '「' + (rec.name || '图片') + '」（' + rec.w + ' × ' + rec.h + '）';
        }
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
      var head = distribute
        ? '已按组导入 ' + list.length + ' 张图片（每张图一张背景）'
        : '已导入 ' + list.length + ' 张图片';
      if (bigImported) {
        head += '；' + bigImported + ' 尺寸较大，编辑可能变慢，建议先压缩到 4000 像素以内再导入';
      }
      toast(head);
      refreshAll();
      autosave();
    }).catch(function (err) {
      M.cancelEdit();
      toast(err && err.message ? err.message : '导入失败：无法读取所选图片', 'err');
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
        withText: noticeOpts.withText !== false,
        scale44: noticeOpts.scale44 !== false,
        edge: noticeOpts.edge !== false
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
        noticeOpts.withText = data.noticeOpts.withText !== false;
        noticeOpts.scale44 = data.noticeOpts.scale44 !== false;
        noticeOpts.edge = data.noticeOpts.edge !== false;
      } else {
        noticeOpts.withText = true;
        noticeOpts.scale44 = true;
        noticeOpts.edge = true;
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
      rq.onblocked = function () { reject(new Error('IndexedDB 被其他标签页占用')); };
    });
  }

  function idbAutosavePut(json) {
    return openAutosaveDb().then(function (db) {
      return new Promise(function (resolve) {
        try {
          var tx = db.transaction(IDB_STORE, 'readwrite');
          tx.objectStore(IDB_STORE).put(json, IDB_KEY);
          tx.oncomplete = function () { db.close(); resolve(true); };
          tx.onerror = function () { db.close(); resolve(false); };
          tx.onabort = function () { db.close(); resolve(false); };
        } catch (e) {
          try { db.close(); } catch (e2) {}
          resolve(false);
        }
      });
    }).catch(function () { return false; });
  }

  function warnThrottled(key, msg, type) {
    var now = Date.now();
    if (perfWarnAt[key] && now - perfWarnAt[key] < 60000) return;
    perfWarnAt[key] = now;
    toast(msg, type || 'err');
  }

  function reportAutosaveFailure(reason) {
    warnThrottled('autosave', '自动暂存失败（' + reason + '）：当前修改可能丢失，请点「保存工程」导出备份到本地文件');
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
    try { data = collectProject(); } catch (e) { reportAutosaveFailure('工程数据整理失败'); return; }
    data.savedAt = Date.now();
    var json;
    try { json = JSON.stringify(data); } catch (e) { reportAutosaveFailure('工程数据无法序列化'); return; }
    var lsOk = false;
    if (json.length <= LS_MAX_CHARS) {
      try { localStorage.setItem(LS_KEY, json); lsOk = true; } catch (e) { lsOk = false; }
    }
    // 性能预警：工程体积 / 图层数量 / 图片总像素过大时提醒，避免浏览器卡顿或暂存失败
    if (json.length > 100 * 1024 * 1024) {
      warnThrottled('bigproj', '工程体积过大（约 ' + round(json.length / 1048576, 1) + ' MB），自动暂存与导出可能很慢或失败，建议先「保存工程」备份并及时精简图片 / 图层');
    }
    var layerTotal = 0;
    Object.keys(M.state.docs || {}).forEach(function (tid) {
      var d = M.state.docs[tid];
      if (!d || !d.slots) return;
      d.slots.forEach(function (sl) { layerTotal += (sl.layers || []).length; });
    });
    if (layerTotal > 120) {
      warnThrottled('layers', '当前工程图层较多（共 ' + layerTotal + ' 个），编辑可能变卡，建议减少重复图层或合并内容');
    }
    var pixelTotal = 0;
    Object.keys(M.state.images || {}).forEach(function (id) {
      var rec = M.state.images[id];
      if (rec) pixelTotal += (Number(rec.w) || 0) * (Number(rec.h) || 0);
    });
    if (pixelTotal > 80000000) {
      warnThrottled('pixels', '工程内图片总像素很大（约 ' + Math.round(pixelTotal / 1000000) + ' MP），缩放与合成可能变慢，建议压缩大图后再导入');
    }
    idbAutosavePut(json).then(function (idbOk) {
      if (!idbOk && !lsOk) reportAutosaveFailure('浏览器存储空间不足或处于隐私模式');
    });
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
      // 粘贴到其他图片 / 组时，蒙版目标若不在当前槽位则由「自动：下方最近图片图层」重新解析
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

  /* ---------- 配置成就（预览通知 / 添加通知图的成就图标与文字） ---------- */
  var ACH_SLOTS = [
    { key: 'normal', label: '普通成就' },
    { key: 'rare', label: '稀有成就' },
    { key: 'legend', label: '传说成就' },
    { key: 'complete', label: '圆满通关' }
  ];
  var NOTICE_GROUPS = [
    { key: 'achievement', label: '成就通知', slots: ACH_SLOTS, fields: ['标题', '名称', '描述'], importable: true },
    {
      key: 'friend', label: '好友通知', fields: ['标题', '名称', '描述'], importable: false,
      slots: [{ key: 'online', label: '好友加入游戏' }, { key: 'offline', label: '好友退出游戏' }]
    },
    { key: 'boot', label: '启动通知', fields: ['标题', '名称', '在线人数'], importable: false, slots: [{ key: 'boot', label: '启动通知' }] }
  ];
  var ACH_API = 'https://api.steampowered.com/IPlayerService/GetGameAchievements/v1/?origin=https%3A%2F%2Fsteamcommunity.com&format=json&language=schinese&x_requested_with=SteamDB&appid=';

  var achIconTokens = {};

  function achApiUrl(appid) {
    return ACH_API + encodeURIComponent(String(appid || '').trim());
  }

  // 自动获取成就 JSON 的代理方式：优先 cors.dev（实测稳定秒开），失败时依次回退 allorigins get / raw
  // 界面只显示 proxy1 / proxy2 / proxy3 代称，不暴露实际代理地址
  function achFetchStrategies(id) {
    var target = achApiUrl(id);
    return [
      { label: 'proxy1', url: 'https://proxy.cors.dev/' + target, timeout: 20000 },
      { label: 'proxy2', url: 'https://api.allorigins.win/get?url=' + encodeURIComponent(target), timeout: 8000, unwrap: true },
      { label: 'proxy3', url: 'https://api.allorigins.win/raw?url=' + encodeURIComponent(target), timeout: 8000 }
    ];
  }

  function fetchAchWithTimeout(url, ms) {
    if (typeof AbortController === 'undefined') {
      return window.fetch(url, { method: 'GET', cache: 'no-store' }).then(function (resp) {
        return resp.text().then(function (text) { return { resp: resp, text: text }; });
      });
    }
    var ctrl = new AbortController();
    var timer = setTimeout(function () { ctrl.abort(); }, ms);
    return window.fetch(url, { method: 'GET', cache: 'no-store', signal: ctrl.signal }).then(function (resp) {
      return resp.text().then(function (text) { return { resp: resp, text: text }; });
    }).then(function (r) {
      clearTimeout(timer);
      return r;
    }, function (err) {
      clearTimeout(timer);
      throw err;
    });
  }

  // 支持纯数字 AppID 或 Steam 商店网址（.../app/3681010/...），返回数字 AppID
  function parseAchAppId(text) {
    var s = String(text || '').trim();
    if (!s) return '';
    if (/^\d+$/.test(s)) return s;
    var m = s.match(/\/app\/(\d+)/i) || s.match(/[?&]appid=(\d+)/i) || s.match(/store\.steampowered\.com\/app\/(\d+)/i);
    return m ? m[1] : '';
  }

  // 成就图标固定链接：hash → https://shared.st.dl.eccdnx.com/community_assets/images/apps/{appid}/{hash}.jpg
  function buildAchIconUrl(raw, appid) {
    var s = String(raw || '').trim();
    if (!s) return '';
    if (/^https?:\/\//i.test(s)) return s;
    if (s.charAt(0) === '/') return 'https://shared.st.dl.eccdnx.com' + s;
    if (appid && /^[a-z0-9_\-.]+$/i.test(s)) {
      var file = /\.(jpe?g|png|webp)$/i.test(s) ? s : (s + '.jpg');
      return 'https://shared.st.dl.eccdnx.com/community_assets/images/apps/' + encodeURIComponent(appid) + '/' + file;
    }
    return '';
  }

  // 默认映射：普通=第1个，稀有=按顺序第一个解锁率低于 25% 的成就（没有则回退第2个），传说=倒数第2个，圆满=倒数第1个（列表不足时自动回退）
  function achDefaultMap(list) {
    var n = list ? list.length : 0;
    if (!n) return { normal: -1, rare: -1, legend: -1, complete: -1 };
    var rareIdx = -1;
    for (var i = 0; i < n; i++) {
      var pct = list[i] ? list[i].percent : null;
      if (typeof pct === 'number' && !isNaN(pct) && pct < 25) {
        rareIdx = i;
        break;
      }
    }
    if (rareIdx < 0) rareIdx = Math.min(1, n - 1);
    return {
      normal: 0,
      rare: rareIdx,
      legend: Math.max(0, n - 2),
      complete: n - 1
    };
  }

  function refreshAchUi() {
    R.invalidate();
    schedulePaint();
    autosave();
  }

  // 拉取并缓存某个成就槽位对应成就的 Steam 图标；失败时保持占位图（可手动上传）
  function loadAchIconForKey(sdKey, idx) {
    var ac = M.state.achievements;
    var a = ac.list[idx];
    var token = (achIconTokens[sdKey] || 0) + 1;
    achIconTokens[sdKey] = token;
    if (!a || !a.iconUrl) return;
    fetch(a.iconUrl, { mode: 'cors', cache: 'force-cache' }).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.blob();
    }).then(function (blob) {
      return new Promise(function (resolve, reject) {
        var fr = new FileReader();
        fr.onload = function () { resolve(String(fr.result || '')); };
        fr.onerror = function () { reject(new Error('读取失败')); };
        fr.readAsDataURL(blob);
      });
    }).then(function (dataUrl) {
      if (!dataUrl || achIconTokens[sdKey] !== token) return null;
      var cfgNow = M.state.achievements.slots[sdKey];
      if (!cfgNow || cfgNow.pick !== idx) return null;
      return M.addImageFromSrc(dataUrl, '成就图标').then(function (rec) {
        if (achIconTokens[sdKey] !== token) return;
        var cfgCur = M.state.achievements.slots[sdKey];
        if (!cfgCur || cfgCur.pick !== idx) return;
        cfgCur.iconSrc = rec.id;
        refreshAchUi();
        refreshAchIconViews();
      });
    }).catch(function () {
      // 图标跨域受限或网络失败：保留占位图，用户可手动上传
    });
  }

  // 仅刷新配置弹窗里的图标预览，不重建输入框（避免异步加载图标时打断输入）
  function refreshAchIconViews() {
    var modal = document.getElementById('achModal');
    if (!modal || modal.hidden) return;
    var boxes = modal.querySelectorAll('.ach-ibox');
    for (var i = 0; i < boxes.length; i++) {
      var key = boxes[i].dataset.slot;
      var rec = M.achIconRec(key);
      var old = boxes[i].querySelector('.ach-ico');
      if (!old) continue;
      if (rec && rec.src) {
        if (old.tagName !== 'IMG' || old.getAttribute('src') !== rec.src) {
          var im = document.createElement('img');
          im.className = 'ach-ico';
          im.src = rec.src;
          im.alt = '';
          boxes[i].insertBefore(im, old);
          boxes[i].removeChild(old);
        }
      } else if (old.tagName !== 'SPAN') {
        var ph = h('span', 'ach-ico ach-ico-ph', 'SNH');
        boxes[i].insertBefore(ph, old);
        boxes[i].removeChild(old);
      }
    }
  }

  function parseAchievementJson(text, appid) {
    var data;
    try {
      data = JSON.parse(String(text || '').trim());
    } catch (e) {
      throw new Error('JSON 格式不正确');
    }
    var arr = null;
    if (Array.isArray(data)) arr = data;
    else if (data && Array.isArray(data.achievements)) arr = data.achievements;
    else if (data && data.response && Array.isArray(data.response.achievements)) arr = data.response.achievements;
    if (!arr) throw new Error('没有找到成就列表（需要 response.achievements 数组）');
    var out = [];
    for (var i = 0; i < arr.length; i++) {
      var a = arr[i] || {};
      var nm = '';
      if (a.displayName !== undefined && a.displayName !== null && a.displayName !== '') nm = a.displayName;
      else if (a.display_name !== undefined && a.display_name !== null && a.display_name !== '') nm = a.display_name;
      else if (a.localized_name !== undefined && a.localized_name !== null && a.localized_name !== '') nm = a.localized_name;
      else if (a.title !== undefined && a.title !== null && a.title !== '') nm = a.title;
      else if (a.name !== undefined && a.name !== null) nm = a.name;
      if (!String(nm).trim()) nm = '成就 ' + (i + 1);
      var ds = '';
      if (a.localized_desc !== undefined && a.localized_desc !== null) ds = a.localized_desc;
      else if (a.description !== undefined && a.description !== null) ds = a.description;
      else if (a.desc !== undefined && a.desc !== null) ds = a.desc;
      var pct = null;
      // 兼容 Steam 接口的 player_percent_unlocked 以及常见的 global_percent / percent 字段
      var pctKeys = ['player_percent_unlocked', 'global_percent', 'percent'];
      for (var pk = 0; pk < pctKeys.length; pk++) {
        var pv = a[pctKeys[pk]];
        if (pv !== undefined && pv !== null && pv !== '') {
          var pn = parseFloat(pv);
          if (!isNaN(pn)) {
            pct = pn;
            break;
          }
        }
      }
      var iconRaw = (a.icon !== undefined && a.icon !== null) ? a.icon :
        ((a.icon_url !== undefined && a.icon_url !== null) ? a.icon_url :
          ((a.iconUrl !== undefined && a.iconUrl !== null) ? a.iconUrl : ''));
      out.push({
        id: String(a.name !== undefined ? a.name : (a.internal_name !== undefined ? a.internal_name : (a.id !== undefined ? a.id : ('ach_' + i)))),
        displayName: String(nm),
        desc: String(ds),
        iconUrl: buildAchIconUrl(iconRaw, appid),
        percent: pct
      });
    }
    if (!out.length) throw new Error('成就列表为空（该游戏可能没有成就）');
    // 按解锁率从高到低排序（无解锁率数据的排在最后，保持原有相对顺序）
    out.sort(function (a, b) {
      var pa = typeof a.percent === 'number' ? a.percent : -1;
      var pb = typeof b.percent === 'number' ? b.percent : -1;
      return pb - pa;
    });
    return out;
  }

  function applyAchList(list, appid) {
    var ac = M.state.achievements;
    var oldId = String(ac.appid || '');
    var newId = String(appid || '');
    var sameGame = oldId && oldId === newId;
    ac.appid = newId;
    ac.list = list;
    var map = achDefaultMap(list);
    var defs = M.defaultAchievements().slots;
    var toLoad = [];
    ACH_SLOTS.forEach(function (sd) {
      if (!ac.slots[sd.key]) ac.slots[sd.key] = {};
      var cfg = ac.slots[sd.key];
      var idx = map[sd.key];
      cfg.pick = idx;
      cfg.title = defs[sd.key].title;
      cfg.name = list[idx].displayName;
      cfg.desc = list[idx].desc;
      if (sameGame && cfg.iconSrc) {
        // 同一游戏重复导入时保留已上传 / 已缓存的图标
      } else {
        cfg.iconSrc = '';
        toLoad.push({ key: sd.key, idx: idx });
      }
    });
    // 切换游戏重新导入时，清掉好友 / 启动通知里沿用旧游戏列表选中的成就图标（默认仍不选择）
    if (!sameGame) {
      NOTICE_GROUPS[1].slots.concat(NOTICE_GROUPS[2].slots).forEach(function (sd) {
        var cfg2 = ac.slots[sd.key];
        if (cfg2 && typeof cfg2.pick === 'number' && cfg2.pick >= 0) {
          cfg2.pick = -1;
          cfg2.iconSrc = '';
        }
      });
    }
    refreshAchUi();
    toLoad.forEach(function (t) {
      loadAchIconForKey(t.key, t.idx);
    });
  }

  function renderAchSlots(host, setStatus, group) {
    host.innerHTML = '';
    var ac = M.state.achievements;
    group = group || NOTICE_GROUPS[0];
    var slots = group.slots || ACH_SLOTS;
    var fieldLabels = group.fields || ['标题', '名称', '描述'];
    var isAchievement = group.key === 'achievement';
    slots.forEach(function (sd) {
      if (!ac.slots[sd.key]) ac.slots[sd.key] = { pick: -1, title: '', name: '', desc: '', iconSrc: '' };
      var cfg = ac.slots[sd.key];
      var card = h('div', 'ach-card');
      var head = h('div', 'ach-card-head');
      head.appendChild(h('b', null, sd.label));
      card.appendChild(head);

      var top = h('div', 'ach-top');
      var ibox = h('div', 'ach-ibox');
      ibox.dataset.slot = sd.key;
      var rec = M.achIconRec(sd.key);
      if (rec && rec.src) {
        var im = document.createElement('img');
        im.className = 'ach-ico';
        im.src = rec.src;
        im.alt = '';
        ibox.appendChild(im);
      } else {
        ibox.appendChild(h('span', 'ach-ico ach-ico-ph', 'SNH'));
      }
      var file = document.createElement('input');
      file.type = 'file';
      file.accept = 'image/*';
      file.hidden = true;
      var up = h('button', 'mini ach-ibtn', '上传图标');
      up.type = 'button';
      up.title = '上传自定义成就图标（显示在预览通知和通知图的图标位）';
      up.addEventListener('click', function () { file.click(); });
      file.addEventListener('change', function () {
        if (!file.files || !file.files[0]) return;
        var f = file.files[0];
        file.value = '';
        M.addImageFromFile(f).then(function (r) {
          achIconTokens[sd.key] = (achIconTokens[sd.key] || 0) + 1;
          cfg.iconSrc = r.id;
          refreshAchUi();
          renderAchSlots(host, setStatus, group);
          if (setStatus) setStatus('已更新「' + sd.label + '」图标', false);
        }, function () {
          if (setStatus) setStatus('图标读取失败：' + (f.name || '文件'), true);
        });
      });
      ibox.appendChild(up);
      ibox.appendChild(file);
      if (cfg.iconSrc) {
        var clr = h('button', 'mini ach-ibtn', '清除');
        clr.type = 'button';
        clr.title = '恢复为 SNH 占位图标';
        clr.addEventListener('click', function () {
          achIconTokens[sd.key] = (achIconTokens[sd.key] || 0) + 1;
          cfg.iconSrc = '';
          if (!isAchievement) cfg.pick = -1;
          refreshAchUi();
          renderAchSlots(host, setStatus, group);
          if (setStatus) setStatus('已恢复「' + sd.label + '」为占位图标', false);
        });
        ibox.appendChild(clr);
      }
      top.appendChild(ibox);

      var fields = h('div', 'ach-fields');
      var selRow = h('div', 'ach-row');
      selRow.appendChild(h('label', 'ach-lab', isAchievement ? '成就' : '图标'));
      var sel = document.createElement('select');
      sel.className = 'text ach-sel';
      var optNone = document.createElement('option');
      optNone.value = '-1';
      optNone.textContent = isAchievement ? '（自定义文字）' : '（不使用成就图标）';
      sel.appendChild(optNone);
      ac.list.forEach(function (a, idx) {
        var o = document.createElement('option');
        o.value = String(idx);
        o.textContent = (idx + 1) + '. ' + a.displayName + (typeof a.percent === 'number' ? ' · ' + a.percent + '%' : '');
        sel.appendChild(o);
      });
      var pickIdx = (typeof cfg.pick === 'number' && cfg.pick >= 0 && cfg.pick < ac.list.length) ? cfg.pick : -1;
      sel.value = String(pickIdx);
      selRow.appendChild(sel);
      fields.appendChild(selRow);

      function addField(labelText, key) {
        var r = h('div', 'ach-row');
        r.appendChild(h('label', 'ach-lab', labelText));
        var inp = document.createElement('input');
        inp.type = 'text';
        inp.className = 'text ach-in';
        inp.spellcheck = false;
        inp.value = cfg[key] || '';
        inp.addEventListener('input', function () {
          cfg[key] = inp.value;
          refreshAchUi();
        });
        r.appendChild(inp);
        fields.appendChild(r);
        return inp;
      }
      addField(fieldLabels[0] || '标题', 'title');
      var nameIn = addField(fieldLabels[1] || '名称', 'name');
      var descIn = addField(fieldLabels[2] || '描述', 'desc');

      sel.addEventListener('change', function () {
        var idx = parseInt(sel.value, 10);
        cfg.pick = isNaN(idx) ? -1 : idx;
        achIconTokens[sd.key] = (achIconTokens[sd.key] || 0) + 1;
        cfg.iconSrc = '';
        if (cfg.pick >= 0 && ac.list[cfg.pick]) {
          if (isAchievement) {
            cfg.name = ac.list[cfg.pick].displayName;
            cfg.desc = ac.list[cfg.pick].desc;
            nameIn.value = cfg.name;
            descIn.value = cfg.desc;
          }
          if (setStatus) setStatus((isAchievement ? '已选择：' : '已选择成就图标：') + ac.list[cfg.pick].displayName, false);
        } else if (setStatus) {
          setStatus(isAchievement ? '使用自定义文字' : '不使用成就图标', false);
        }
        refreshAchUi();
        refreshAchIconViews();
        if (cfg.pick >= 0) loadAchIconForKey(sd.key, cfg.pick);
      });

      top.appendChild(fields);
      card.appendChild(top);
      host.appendChild(card);
    });
  }

  function openAchConfig() {
    var mask = document.getElementById('achModal');
    var body = document.getElementById('achBody');
    body.innerHTML = '';
    var ac = M.state.achievements;
    body.appendChild(h('p', 'about-intro', '用于「预览通知」和「添加通知图」的成就 / 好友 / 启动通知图标与文字；导入成就后可选择成就图标，其余可自由编辑文字或上传图标。'));

    var imp = h('div', 'ach-import');
    var row1 = h('div', 'ach-improw');
    row1.appendChild(h('label', 'ach-lab', 'AppID / 商店链接'));
    var appin = document.createElement('input');
    appin.type = 'text';
    appin.className = 'text mono ach-appid';
    appin.spellcheck = false;
    appin.placeholder = '如 3489700 或 https://store.steampowered.com/app/3681010?snr=5000_5100__';
    appin.value = ac.appid || '';
    row1.appendChild(appin);
    var autoBtn = h('button', 'btn primary ach-auto', '自动获取成就');
    autoBtn.type = 'button';
    autoBtn.title = '自动通过公共代理获取并导入成就列表，无需手动复制粘贴；失败时可点「打开成就接口」手动复制';
    row1.appendChild(autoBtn);
    var openBtn = h('button', 'btn ach-open', '打开成就接口');
    openBtn.type = 'button';
    openBtn.title = '在新标签页打开 Steam 成就接口地址；自动获取失败时，复制页面返回的 JSON 粘贴到下方解析';
    row1.appendChild(openBtn);
    imp.appendChild(row1);
    imp.appendChild(h('div', 'ach-note', '操作：填写 AppID 或商店链接 → 点「自动获取成就」通过公共代理自动导入；若自动获取失败，可点「打开成就接口」（可能需要加速器）→ 在返回页面按 Ctrl+A 全选、Ctrl+C 复制成就 JSON，粘贴到下方解析。'));
    var ta = document.createElement('textarea');
    ta.className = 'text mono ach-json';
    ta.rows = 3;
    ta.spellcheck = false;
    ta.placeholder = '粘贴接口返回的 JSON（如 {"response":{"achievements":[...]}}）';
    imp.appendChild(ta);
    var row2 = h('div', 'ach-improw2');
    var parseBtn = h('button', 'mini', '解析粘贴的 JSON');
    parseBtn.type = 'button';
    var statusEl = h('span', 'ach-status');
    row2.appendChild(parseBtn);
    row2.appendChild(statusEl);
    imp.appendChild(row2);
    body.appendChild(imp);

    body.appendChild(h('h4', null, '成就通知的图标与文字'));
    var slotsHost = h('div', 'ach-slots');
    body.appendChild(slotsHost);

    body.appendChild(h('h4', null, '好友通知的图标与文字'));
    var friendHost = h('div', 'ach-slots');
    body.appendChild(friendHost);

    body.appendChild(h('h4', null, '启动通知的图标与文字'));
    var bootHost = h('div', 'ach-slots');
    body.appendChild(bootHost);

    var actions = h('div', 'op-actions');
    var resetBtn = h('button', 'btn', '恢复默认');
    resetBtn.type = 'button';
    resetBtn.title = '恢复默认文字与图标（成就通知按列表默认映射重新加载图标，好友 / 启动恢复默认文字与占位图标）';
    var initBtn = h('button', 'btn', '恢复初始');
    initBtn.type = 'button';
    initBtn.title = '清空导入的成就列表与所有自定义配置，恢复到未导入成就前的默认预览';
    var doneBtn = h('button', 'btn primary', '完成');
    doneBtn.type = 'button';
    actions.appendChild(initBtn);
    actions.appendChild(resetBtn);
    actions.appendChild(doneBtn);
    body.appendChild(actions);

    function setStatus(msg, isErr) {
      statusEl.textContent = msg || '';
      statusEl.className = 'ach-status' + (isErr ? ' err' : '');
    }

    function renderAllSlots() {
      renderAchSlots(slotsHost, setStatus, NOTICE_GROUPS[0]);
      renderAchSlots(friendHost, setStatus, NOTICE_GROUPS[1]);
      renderAchSlots(bootHost, setStatus, NOTICE_GROUPS[2]);
    }

    if (ac.list.length) setStatus('已载入 ' + ac.list.length + ' 个成就' + (ac.appid ? '（AppID ' + ac.appid + '）' : ''), false);
    renderAllSlots();

    function autoFetchAchievements() {
      var rawAuto = String(appin.value || '').trim();
      if (!rawAuto) {
        setStatus('请先填写 AppID 或商店链接', true);
        appin.focus();
        return;
      }
      var idAuto = parseAchAppId(rawAuto);
      if (!idAuto) {
        setStatus('无法识别 AppID，请填写纯数字或商店链接', true);
        appin.focus();
        return;
      }
      var strategies = achFetchStrategies(idAuto);
      var si = 0;
      var lastErr = '';
      var oldLabel = autoBtn.textContent;
      autoBtn.disabled = true;
      autoBtn.textContent = '获取中…';

      function restoreBtn() {
        autoBtn.disabled = false;
        autoBtn.textContent = oldLabel;
      }
      function tryNextStrategy() {
        if (si >= strategies.length) {
          restoreBtn();
          setStatus('自动获取失败：' + (lastErr || '网络异常') +
            '；可点「打开成就接口」按 Ctrl+A 全选、Ctrl+C 复制 JSON 粘贴到下方解析', true);
          return;
        }
        var st = strategies[si++];
        setStatus('正在自动获取成就列表（' + st.label + '）…', false);
        fetchAchWithTimeout(st.url, st.timeout || 15000).then(function (r) {
          if (!r.resp.ok) throw new Error('HTTP ' + r.resp.status);
          var body = r.text;
          if (st.unwrap) {
            var wrap = JSON.parse(body);
            body = wrap && wrap.contents;
            if (typeof body !== 'string') throw new Error('代理响应缺少 contents');
          }
          var trimmed = String(body || '').trim();
          var list;
          try {
            list = parseAchievementJson(trimmed, idAuto);
          } catch (parseErr) {
            throw new Error('返回内容不是有效成就 JSON（' + parseErr.message + '）');
          }
          ta.value = trimmed;
          applyAchList(list, idAuto);
          appin.value = M.state.achievements.appid || idAuto;
          renderAllSlots();
          restoreBtn();
          setStatus('已自动获取并导入 ' + list.length + ' 个成就（AppID ' + idAuto + '，来源：' + st.label + '）', false);
          autosave();
        }).catch(function (err) {
          lastErr = err && err.message ? err.message : String(err);
          tryNextStrategy();
        });
      }
      tryNextStrategy();
    }
    autoBtn.addEventListener('click', autoFetchAchievements);
    appin.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !autoBtn.disabled) {
        e.preventDefault();
        autoFetchAchievements();
      }
    });

    openBtn.addEventListener('click', function () {
      var raw = String(appin.value || '').trim();
      if (!raw) {
        setStatus('请先填写 AppID 或商店链接', true);
        appin.focus();
        return;
      }
      var id = parseAchAppId(raw);
      if (!id) {
        setStatus('无法识别 AppID，请填写纯数字或商店链接', true);
        appin.focus();
        return;
      }
      window.open(achApiUrl(id), '_blank', 'noopener');
      setStatus('已打开接口（AppID ' + id + '），在返回页面按 Ctrl+A 全选、Ctrl+C 复制 JSON 粘贴到下方解析', false);
    });
    parseBtn.addEventListener('click', function () {
      try {
        var rawIn = String(appin.value || '').trim();
        var id = parseAchAppId(rawIn);
        if (rawIn && !id) {
          setStatus('无法识别 AppID，请填写纯数字或商店链接', true);
          appin.focus();
          return;
        }
        if (!id) id = String(M.state.achievements.appid || '');
        // 若输入框为空，尝试从 JSON 根部的 appid 字段读取
        if (!id) {
          try {
            var rawData = JSON.parse(String(ta.value || '').trim());
            var found = rawData && (rawData.appid || (rawData.response && rawData.response.appid));
            if (found && /^\d+$/.test(String(found))) id = String(found);
          } catch (e) { /* 交给下面的解析错误提示 */ }
        }
        if (!id) {
          setStatus('请先在上方填写 AppID 或商店链接（拼接图标链接需要 AppID），再点解析', true);
          appin.focus();
          return;
        }
        if (!String(ta.value || '').trim()) {
          setStatus('请先粘贴 JSON', true);
          ta.focus();
          return;
        }
        var list = parseAchievementJson(ta.value, id);
        applyAchList(list, id);
        appin.value = M.state.achievements.appid || id;
        renderAllSlots();
        setStatus('已导入 ' + list.length + ' 个成就（AppID ' + id + '）', false);
      } catch (err) {
        setStatus('解析失败：' + (err && err.message ? err.message : '格式不正确'), true);
      }
    });
    resetBtn.addEventListener('click', function () {
      var ac2 = M.state.achievements;
      var defs = M.defaultAchievements().slots;
      var n = ac2.list.length;
      var map = achDefaultMap(ac2.list);
      var toLoad = [];
      ACH_SLOTS.forEach(function (sd) {
        var cfg = ac2.slots[sd.key] || (ac2.slots[sd.key] = {});
        achIconTokens[sd.key] = (achIconTokens[sd.key] || 0) + 1;
        cfg.iconSrc = '';
        if (n && ac2.list[map[sd.key]]) {
          cfg.pick = map[sd.key];
          cfg.title = defs[sd.key].title;
          cfg.name = ac2.list[map[sd.key]].displayName;
          cfg.desc = ac2.list[map[sd.key]].desc;
          toLoad.push({ key: sd.key, idx: map[sd.key] });
        } else {
          cfg.pick = -1;
          cfg.title = defs[sd.key].title;
          cfg.name = defs[sd.key].name;
          cfg.desc = defs[sd.key].desc;
        }
      });
      NOTICE_GROUPS[1].slots.concat(NOTICE_GROUPS[2].slots).forEach(function (sd) {
        var cfg2 = ac2.slots[sd.key] || (ac2.slots[sd.key] = {});
        achIconTokens[sd.key] = (achIconTokens[sd.key] || 0) + 1;
        cfg2.pick = -1;
        cfg2.title = defs[sd.key].title;
        cfg2.name = defs[sd.key].name;
        cfg2.desc = defs[sd.key].desc;
        cfg2.iconSrc = '';
      });
      refreshAchUi();
      renderAllSlots();
      toLoad.forEach(function (t) { loadAchIconForKey(t.key, t.idx); });
      setStatus('已恢复默认选择、文字与图标', false);
    });
    initBtn.addEventListener('click', function () {
      ['normal', 'rare', 'legend', 'complete', 'online', 'offline', 'boot'].forEach(function (k) {
        achIconTokens[k] = (achIconTokens[k] || 0) + 1;
      });
      M.state.achievements = M.defaultAchievements();
      appin.value = '';
      ta.value = '';
      refreshAchUi();
      renderAllSlots();
      setStatus('已恢复初始默认（未导入成就）', false);
    });
    doneBtn.addEventListener('click', closeAchConfig);
    mask.hidden = false;
  }

  function closeAchConfig() {
    var mask = document.getElementById('achModal');
    if (mask) mask.hidden = true;
    R.invalidate();
    schedulePaint();
    refreshThumbs();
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
    var doc = M.activeCanvas();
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
    var doc = M.activeCanvas();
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
    var doc = M.activeCanvas();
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
      toast('扩图结果生成失败', 'err');
    });
  }

  function renderAbout() {
    var host = document.getElementById('aboutBody');
    if (!host || host.dataset.ready) return;
    host.dataset.ready = '1';

    host.appendChild(el('p', 'about-intro',
      'Backdrop Studio 是 SteamNotifierHooray 的通知背景制作工具：导入图片并排版后导出，通知背景图放入 userdata\\config\\NotifyBackgrounds，通知主题放入 userdata\\config\\Themes。'));

    host.appendChild(el('div', 'about-meta', '作者：诗木'));

    var links = el('div', 'about-links');
    function addAboutLink(label, href) {
      var a = el('a', 'about-link', label);
      a.href = href;
      a.target = '_blank';
      a.rel = 'noopener';
      links.appendChild(a);
    }
    addAboutLink('B 站 · SNH 使用教程', M.BILIBILI);
    addAboutLink('下载 · SNH 主程序', 'https://shimu.lanzoum.com/b03riloti');
    addAboutLink('下载 · SNH 成就主题', 'https://shimu.lanzoum.com/b03rilova');
    var linksSep = el('span', 'about-sep', '|');
    linksSep.setAttribute('aria-hidden', 'true');
    links.appendChild(linksSep);
    var tourBtn = el('button', 'about-tour-btn', '首次使用引导');
    tourBtn.type = 'button';
    tourBtn.title = '重新观看首次使用引导（仅打开引导，不会跳转网页）';
    tourBtn.addEventListener('click', function () {
      closeAbout();
      showTour();
    });
    links.appendChild(tourBtn);
    host.appendChild(links);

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
      ['方向键 / Shift+方向键', '微调位置 1px / 10px'],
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

    host.appendChild(el('h4', null, '更新日志'));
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
    if (decoCustomSummaryUpdater) decoCustomSummaryUpdater();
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
    if (decoCustomSummaryUpdater) decoCustomSummaryUpdater();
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

    // 图层右键菜单：点击其他地方 / Esc / 滚动列表时关闭
    window.addEventListener('pointerdown', function (e) {
      if (layerCtxEl && !layerCtxEl.contains(e.target)) closeLayerCtxMenu();
    }, true);
    window.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeLayerCtxMenu();
    });
    window.addEventListener('blur', closeLayerCtxMenu);
    window.addEventListener('resize', closeLayerCtxMenu);
    if (els.layerList) els.layerList.addEventListener('scroll', closeLayerCtxMenu);
    if (els.slotList) els.slotList.addEventListener('scroll', closeLayerCtxMenu);

    var cfCloseBtn = document.getElementById('cfClose');
    if (cfCloseBtn) cfCloseBtn.addEventListener('click', closeCustomFrameModal);
    var cfDoneBtn = document.getElementById('cfDone');
    if (cfDoneBtn) cfDoneBtn.addEventListener('click', closeCustomFrameModal);
    var cfMaskEl = document.getElementById('customFrameModal');
    if (cfMaskEl) cfMaskEl.addEventListener('click', function (e) {
      if (e.target === this) closeCustomFrameModal();
    });
    var cfExampleBtn = document.getElementById('cfExample');
    if (cfExampleBtn) cfExampleBtn.addEventListener('click', function () {
      if (!cfState.layer) return;
      cfLog('正在套用 BG3 示例边框素材…');
      cfApplyJsonText(JSON.stringify(CF_BG3_EXAMPLE));
    });
    var cfImportBtn = document.getElementById('cfImportBtn');
    var cfFileJson = document.getElementById('cfFileJson');
    if (cfImportBtn && cfFileJson) cfImportBtn.addEventListener('click', function () {
      if (!cfState.layer) return;
      cfFileJson.click();
    });
    if (cfFileJson) cfFileJson.addEventListener('change', function () {
      var f = cfFileJson.files && cfFileJson.files[0];
      cfFileJson.value = '';
      if (!f || !cfState.layer) return;
      var fr = new FileReader();
      fr.onload = function () {
        cfLog('正在载入配置：' + f.name);
        cfApplyJsonText(String(fr.result || ''));
      };
      fr.onerror = function () { cfLog('读取配置文件失败', 'err'); };
      fr.readAsText(f);
    });
    var cfExportBtn = document.getElementById('cfExportBtn');
    if (cfExportBtn) cfExportBtn.addEventListener('click', function () {
      if (!cfState.layer) return;
      var txt = JSON.stringify(cfBuildJsonConfig(cfState.layer), null, 2);
      var blob = new Blob([txt], { type: 'application/json' });
      var fname = '自定义素材边框配置.json';
      downloadBlob(blob, fname);
      cfLog('配置已导出：' + fname, 'ok');
    });
    var cfBgSel = document.getElementById('cfPreviewBg');
    if (cfBgSel) cfBgSel.addEventListener('change', function () {
      cfState.previewBg = cfBgSel.value || 'dark';
      cfUpdatePreview();
    });
    cfBindLinesControls();

    document.getElementById('btnAchConfig').addEventListener('click', openAchConfig);
    document.getElementById('achClose').addEventListener('click', closeAchConfig);
    document.getElementById('achModal').addEventListener('click', function (e) {
      if (e.target === this) closeAchConfig();
    });

    document.getElementById('opClose').addEventListener('click', closeOutpaint);
    document.getElementById('opCancel').addEventListener('click', closeOutpaint);
    document.getElementById('opApply').addEventListener('click', applyOutpaint);
    document.getElementById('outpaintModal').addEventListener('click', function (e) {
      if (e.target === this) closeOutpaint();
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
    document.getElementById('btnSyncGroup').addEventListener('click', syncGroup);
    document.getElementById('btnClearSlot').addEventListener('click', clearSlot);

    document.getElementById('btnAddImage').addEventListener('click', function () {
      els.fileImage.click();
    });
    document.getElementById('btnAddGradient').addEventListener('click', addGradientLayer);
    document.getElementById('btnAddSolid').addEventListener('click', addSolidLayer);
    document.getElementById('btnAddText').addEventListener('click', addTextLayer);
    document.getElementById('btnAddBorder').addEventListener('click', addBorderLayer);
    document.getElementById('btnAddLine').addEventListener('click', addLineLayer);
    document.getElementById('btnAddBackdrop').addEventListener('click', addBackdropLayer);
    var btnDeco = document.getElementById('btnAddDeco');
    if (btnDeco) btnDeco.addEventListener('click', addDecoLayer);
    var btnAtmos = document.getElementById('btnAddAtmos');
    if (btnAtmos) btnAtmos.addEventListener('click', addAtmosLayer);

    document.getElementById('btnAddNotice').addEventListener('click', openNoticePicker);
    document.getElementById('ntClose').addEventListener('click', closeNoticePicker);
    document.getElementById('ntDone').addEventListener('click', closeNoticePicker);
    document.getElementById('ntWithText').addEventListener('change', function () {
      noticeOpts.withText = this.checked;
      drawNoticeThumbs();
      autosave();
    });
    document.getElementById('ntScale44').addEventListener('change', function () {
      noticeOpts.scale44 = this.checked;
      autosave();
    });
    document.getElementById('ntEdge').addEventListener('change', function () {
      noticeOpts.edge = this.checked;
      drawNoticeThumbs();
      autosave();
    });
    document.getElementById('noticeModal').addEventListener('click', function (e) {
      if (e.target === this) closeNoticePicker();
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

      // 添加通知图弹窗打开时，仅响应 Esc 关闭
      var ntMask = document.getElementById('noticeModal');
      if (ntMask && !ntMask.hidden) {
        if (key === 'escape') {
          e.preventDefault();
          closeNoticePicker();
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
          closeAchConfig();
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
          closeCustomFrameModal();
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
        if (M.selectedLayers().length || M.layer()) {
          e.preventDefault();
          deleteSelectedLayers();
        }
        return;
      }

      if (key === 'escape') {
        focusLayer(null);
        refreshLayers();
        refreshProps();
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

  /* ---------- 首次使用引导（仅首次显示，不重复提醒；关于页可重新观看） ---------- */
  var TOUR_KEY = 'snh_tour_done_v1';
  var tourEls = null;

  function tourSeen() {
    try { return localStorage.getItem(TOUR_KEY) === '1'; } catch (e) { return true; }
  }

  function markTourSeen() {
    try { localStorage.setItem(TOUR_KEY, '1'); } catch (e) { /* 忽略隐私模式等存储异常 */ }
  }

  function closeTour() {
    if (!tourEls) return;
    if (tourEls.root && tourEls.root.parentNode) tourEls.root.parentNode.removeChild(tourEls.root);
    if (tourEls.onKey) window.removeEventListener('keydown', tourEls.onKey, true);
    if (tourEls.onResize) window.removeEventListener('resize', tourEls.onResize);
    tourEls = null;
    markTourSeen();
  }

  function showTour() {
    var steps = [
      { sel: '.tabs', title: '① 选择模板', text: '顶部可切换成就通知 / 好友通知 / 启动通知 / 主题海报，不同模板提供不同的图层类型与导出方式。' },
      { sel: '.panel-left', title: '② 导入图片与添加图层', text: '左侧「组内图片」管理每张背景图；用「导入图片」(Ctrl+I) 或直接拖入画布添加图片，再用「图层」区的按钮添加渐变、边框、文字、装饰等图层。右键图层或组内图片还有更多快捷操作。' },
      { sel: '.stage', title: '③ 画布与参考位', text: '拖动排版时会自动吸附其他图层、参考位并显示对齐线，按住 Alt 可临时关闭吸附；滚轮缩放，空格 + 拖动平移；黄色虚线是通知图标与文字参考位。' },
      { sel: '.stage-bar', title: '④ 画布下方工具栏', text: '「历史」保存历史版本快照，可随时回退到之前任意几步；「适应」让画布适应窗口大小；「参考线」显示通知图标与文字参考位；「预览通知」在画布上叠加通知文字与图标预览，方便对位。' },
      { sel: '.panel-right', title: '⑤ 右侧属性面板', text: '选中图层后在右侧调整名称、位置、蒙版、图片调整、边框 / 装饰等参数；修改会自动暂存，也可用顶部「历史」回退。' },
      { sel: '.top-actions', title: '⑥ 保存与导出', text: '在这里导出当前图片、本组图片或主题包；建议先「保存工程」备份。可在「关于」里随时重新观看本引导。' }
    ];
    var idx = 0;
    var root = h('div', 'tour-layer');
    root.id = 'tourLayer';
    var spot = h('div', 'tour-spot');
    var card = h('div', 'tour-card');
    card.style.width = '340px';
    root.appendChild(spot);
    root.appendChild(card);
    document.body.appendChild(root);
    var onKey = function (e) {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeTour();
      }
    };
    window.addEventListener('keydown', onKey, true);
    var onResize = function () { renderStep(); };
    window.addEventListener('resize', onResize);
    tourEls = { root: root, onKey: onKey, onResize: onResize };

    function placeCard(targetRect) {
      var cw = 340;
      var cr = card.getBoundingClientRect();
      var ch = cr.height || 170;
      var left;
      var top;
      if (targetRect && targetRect.width) {
        left = targetRect.right + 14;
        if (left + cw > window.innerWidth - 12) left = targetRect.left - cw - 14;
        if (left < 12) left = Math.max(12, Math.min(window.innerWidth - cw - 12, targetRect.left + targetRect.width / 2 - cw / 2));
        top = Math.max(12, Math.min(window.innerHeight - ch - 12, targetRect.top + Math.min(targetRect.height / 2, 120) - ch / 2));
      } else {
        left = Math.max(12, (window.innerWidth - cw) / 2);
        top = Math.max(12, (window.innerHeight - ch) / 2);
      }
      card.style.left = left + 'px';
      card.style.top = top + 'px';
    }

    function renderStep() {
      var st = steps[idx];
      var target = document.querySelector(st.sel);
      var rect = target ? target.getBoundingClientRect() : null;
      if (rect && rect.width && rect.height) {
        spot.style.display = 'block';
        spot.style.left = Math.max(0, rect.left - 6) + 'px';
        spot.style.top = Math.max(0, rect.top - 6) + 'px';
        spot.style.width = Math.min(window.innerWidth, rect.width + 12) + 'px';
        spot.style.height = Math.min(window.innerHeight, rect.height + 12) + 'px';
      } else {
        spot.style.display = 'none';
      }
      card.innerHTML = '';
      card.appendChild(h('div', 'tour-step', (idx + 1) + ' / ' + steps.length));
      card.appendChild(h('div', 'tour-title', st.title));
      card.appendChild(h('p', 'tour-text', st.text));
      var actions = h('div', 'tour-actions');
      var skip = h('button', 'mini', '跳过');
      skip.type = 'button';
      skip.addEventListener('click', closeTour);
      actions.appendChild(skip);
      if (idx > 0) {
        var prev = h('button', 'mini', '上一步');
        prev.type = 'button';
        prev.addEventListener('click', function () { idx--; renderStep(); });
        actions.appendChild(prev);
      }
      var next = h('button', 'mini primary', idx === steps.length - 1 ? '开始使用' : '下一步');
      next.type = 'button';
      next.addEventListener('click', function () {
        if (idx >= steps.length - 1) closeTour();
        else { idx++; renderStep(); }
      });
      actions.appendChild(next);
      card.appendChild(actions);
      placeCard(rect);
    }
    renderStep();
    setTimeout(function () {
      if (tourEls && tourEls.root === root) renderStep();
    }, 160);
  }

  function maybeStartTour(isFresh) {
    // 嵌入 iframe（如自检页面）时不自动弹出引导，避免遮挡测试操作
    if (window.top !== window.self) return;
    if (!isFresh || tourSeen()) return;
    setTimeout(function () {
      if (!tourEls && !tourSeen()) showTour();
    }, 450);
  }

  /* ---------- 启动 ---------- */
  function startFresh() {
    projectName = DEFAULT_PROJECT_NAME;
    if (SNH.themepack && SNH.themepack.setSaved) SNH.themepack.setSaved(null);
    M.state.view.guides = true;
    M.state.view.preview = false;
    noticeOpts.withText = true;
    noticeOpts.scale44 = true;
    noticeOpts.edge = true;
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
        maybeStartTour(true);
        return;
      }
      return applyProject(data, true).then(function () {
        toast('已恢复上次编辑的内容');
      });
    }).catch(function () {
      startFresh();
      maybeStartTour(true);
    });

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
    startTour: showTour,
    tourSeen: tourSeen,
    __test: { snapTargets: snapTargets, applySnap: applySnap },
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

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
