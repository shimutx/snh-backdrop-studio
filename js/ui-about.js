/* ===== SNH Backdrop Studio · 交互与界面 · 关于 / 扩图弹窗 ===== */
(function () {
  'use strict';

  var SNH = window.SNH;
  var M = SNH.model;
  var R = SNH.render;
  var _ = (SNH._ui = SNH._ui || {});
  var autosave = _.autosave;
  var h = _.h;
  var hint = _.hint;
  var refreshLayers = _.refreshLayers;
  var refreshProps = _.refreshProps;
  var refreshThumbs = _.refreshThumbs;
  var toast = _.toast;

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

  _.applyOutpaint = applyOutpaint;
  _.closeOutpaint = closeOutpaint;
  _.openOutpaint = openOutpaint;
  _.renderAbout = renderAbout;
})();
