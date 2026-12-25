/* ===== SNH Backdrop Studio · 交互与界面 · 属性面板构建 ===== */
(function () {
  'use strict';

  var SNH = window.SNH;
  var M = SNH.model;
  var R = SNH.render;
  var _ = (SNH._ui = SNH._ui || {});
  var KIND = _.KIND;
  var alignSelectedLayers = _.alignSelectedLayers;
  var autosave = _.autosave;
  var block = _.block;
  var btnRow = _.btnRow;
  var clamp = _.clamp;
  var colorRow = _.colorRow;
  var commit = _.commit;
  var distributeSelectedLayers = _.distributeSelectedLayers;
  var els = _.els;
  var fitView = _.fitView;
  var groupSelectedLayers = _.groupSelectedLayers;
  var h = _.h;
  var hint = _.hint;
  var hsvToHex = _.hsvToHex;
  var labelRow = _.labelRow;
  var makeColorField = _.makeColorField;
  var maskBrush = _.maskBrush;
  var mergeSelectedImages = _.mergeSelectedImages;
  var parseHex6 = _.parseHex6;
  var refreshAll = _.refreshAll;
  var refreshLayers = _.refreshLayers;
  var refreshThumbs = _.refreshThumbs;
  var renameGroupById = _.renameGroupById;
  var rgbToHsv = _.rgbToHsv;
  var round = _.round;
  var schedulePaint = _.schedulePaint;
  var selectGroupById = _.selectGroupById;
  var selectRow = _.selectRow;
  var setColorField = _.setColorField;
  var sliderRow = _.sliderRow;
  var syncers = _.syncers;
  var toast = _.toast;
  var ungroupById = _.ungroupById;
  var ungroupSelectedLayers = _.ungroupSelectedLayers;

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
        syncCb.checked = _.slotNameSync;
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
          if (_.slotNameSync) {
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
          if (_.slotNameSync) {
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
          if (_.slotNameSync) {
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
          if (_.slotNameSync) {
            curSlot.label = v;
            sNameIn.value = v;
          }
          paintSlotCard();
          sDirty = false;
          commit();
        });

        syncCb.addEventListener('change', function () {
          _.slotNameSync = syncCb.checked;
          try { window.localStorage.setItem('snh_slot_name_sync', _.slotNameSync ? '1' : '0'); } catch (e) { /* 忽略 */ }
          if (_.slotNameSync) {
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
          toast(_.slotNameSync ? '已开启同步名称' : '已关闭同步名称');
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
    else if (L.type === 'text') _.buildTextProps(host, L, doc);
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

    // 蒙版预设：用预设形状把图片擦成透明，露出底下的纯色或图片
    var mk = M.ensureImageMask(L);
    var bm = block('蒙版预设', (M.IMAGE_MASKS.length - 1) + ' 种');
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

    var be = block('扩图', '铺满');
    var opRow = h('div', 'btn-row');
    var opBtn = h('button', 'mini', '扩图铺满');
    opBtn.title = '图片没铺满画布时，用边缘内容延展补齐空白';
    opBtn.addEventListener('click', _.openOutpaint);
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
    bf.body.appendChild(btnRow([{
      label: '重置调整', run: function () {
        L.blur = 0; L.bright = 100; L.contrast = 100; L.saturate = 100;
        L.hue = 0; L.grain = 0; L.vignette = 0;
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
        if (_.aspectLock && old > 0) {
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

    var lockBtn = h('button', 'mini' + (_.aspectLock ? ' on' : ''), _.aspectLock ? '锁定' : '自由');
    lockBtn.title = _.aspectLock
      ? '已锁定宽高比：拖动缩放手柄保持等比（按住 Shift 临时自由），改 W/H 会同步另一边'
      : '未锁定：拖动缩放手柄可分别改变宽高（按住 Shift 临时等比），W/H 各自独立';
    lockBtn.addEventListener('click', function () {
      _.aspectLock = !_.aspectLock;
      lockBtn.textContent = _.aspectLock ? '锁定' : '自由';
      lockBtn.classList.toggle('on', _.aspectLock);
      lockBtn.title = _.aspectLock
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
    _.decoCustomSummaryUpdater = null;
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
        if (st[0] === 'custom' && _.customRoleCount(L) === 0) _.openCustomFrameModal(L);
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
      editBtn.addEventListener('click', function () { _.openCustomFrameModal(L); });
      editWrap.appendChild(editBtn);
      var customSummaryEl = h('span', 'hint', _.customRoleSummary(L));
      editWrap.appendChild(customSummaryEl);
      b.body.appendChild(editWrap);
      _.decoCustomSummaryUpdater = function () { customSummaryEl.textContent = _.customRoleSummary(L); };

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

  _.applyMaskBrushAt = applyMaskBrushAt;
  _.borderColorRow = borderColorRow;
  _.refreshProps = refreshProps;
})();
