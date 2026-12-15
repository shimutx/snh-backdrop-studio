/* ===== SNH Backdrop Studio · 数据模型 ===== */
(function () {
  'use strict';

  var SNH = (window.SNH = window.SNH || {});
  var M = (SNH.model = {});

  var seed = 0;
  M.uid = function (prefix) {
    seed += 1;
    return (prefix || 'id') + '_' + seed.toString(36) + Math.random().toString(36).slice(2, 5);
  };

  /* ---------- 参考线（程序 456×106 / 410×132 布局 ×3 等比放大） ---------- */
  M.GUIDES = {
    achievement: {
      note: '推荐画布尺寸 1368×318，程序支持自适应高 DPI，兼容 8K 屏幕。',
      icon: { x: 66, y: 54, w: 210, h: 210, round: false, label: '成就图标' },
      rows: [
        { x: 339, y: 60, w: 760, h: 60, label: '成就标题' },
        { x: 339, y: 141, w: 760, h: 60, label: '成就名称' },
        { x: 339, y: 213, w: 760, h: 60, label: '成就描述' }
      ]
    },
    friend: {
      note: '推荐画布尺寸 1368×318，程序支持自适应高 DPI，兼容 8K 屏幕。',
      icon: { x: 66, y: 54, w: 210, h: 210, round: false, label: '好友头像' },
      rows: [
        { x: 339, y: 60, w: 760, h: 60, label: '通知标题' },
        { x: 339, y: 141, w: 760, h: 60, label: '好友通知标题' },
        { x: 339, y: 213, w: 760, h: 60, label: '好友通知描述' }
      ]
    },
    boot: {
      note: '推荐画布尺寸 1230×396，程序支持自适应高 DPI，兼容 8K 屏幕。',
      icon: { x: 90, y: 90, w: 216, h: 216, round: true, label: '通知图标' },
      rows: [
        { x: 360, y: 90, w: 720, h: 60, label: '通知标题' },
        { x: 360, y: 165, w: 720, h: 60, label: '通知描述' },
        { x: 360, y: 249, w: 720, h: 60, label: '在线人数' }
      ]
    }
  };

  /* ---------- 三套模板 ---------- */
  M.TEMPLATES = [
    {
      id: 'achievement',
      label: '成就通知',
      short: '1368×318',
      note: '4 张一组',
      w: 1368,
      h: 318,
      slots: [
        { key: 'normal', label: '普通成就', file: '成就_普通' },
        { key: 'rare', label: '稀有成就', file: '成就_稀有' },
        { key: 'legend', label: '传说成就', file: '成就_传说' },
        { key: 'complete', label: '圆满通关', file: '成就_圆满' }
      ]
    },
    {
      id: 'friend',
      label: '好友通知',
      short: '1368×318',
      note: '2 张一组',
      w: 1368,
      h: 318,
      slots: [
        { key: 'online', label: '好友进入游戏', file: '好友_进入' },
        { key: 'offline', label: '好友退出游戏', file: '好友_退出' }
      ]
    },
    {
      id: 'boot',
      label: '启动通知',
      short: '1230×396',
      note: '1 张一组',
      w: 1230,
      h: 396,
      slots: [{ key: 'boot', label: '启动通知', file: '启动通知' }]
    }
  ];

  M.templateById = function (id) {
    for (var i = 0; i < M.TEMPLATES.length; i++) {
      if (M.TEMPLATES[i].id === id) return M.TEMPLATES[i];
    }
    return M.TEMPLATES[0];
  };

  /* ---------- 混合模式 ---------- */
  M.BLENDS = [
    ['normal', '正常'],
    ['multiply', '正片叠底'],
    ['screen', '滤色'],
    ['overlay', '叠加'],
    ['soft-light', '柔光'],
    ['hard-light', '强光'],
    ['darken', '变暗'],
    ['lighten', '变亮'],
    ['color-dodge', '颜色减淡'],
    ['color', '颜色'],
    ['luminosity', '明度'],
    ['difference', '差值']
  ];

  M.FADE_EDGES = [
    ['none', '无'],
    ['left', '左侧淡出'],
    ['right', '右侧淡出'],
    ['top', '顶部淡出'],
    ['bottom', '底部淡出']
  ];

  /* ---------- 状态 ---------- */
  M.state = {
    templateId: 'achievement',
    docs: {},          // templateId -> doc
    images: {},        // imageId -> { id, el, src, w, h, name }
    activeSlotId: null,
    activeLayerId: null,
    tool: 'move',
    view: { scale: 1, x: 0, y: 0, fit: true, guides: true, preview: false }
  };

  /* ---------- 通知预览：程序实际文案与字体参数 ---------- */
  M.PREVIEW = {
    titleColor: '#F5F5F5',   // ARGB -657931
    descColor: '#D3D3D3',    // ARGB -2894893
    dotColor: '#4CD964',
    achievement: [
      { row: 0, text: '解锁成就！', size: 14, bold: false, tone: 'title', glyph: 'trophy' },
      { row: 1, text: '成就名称', size: 14, bold: true, tone: 'title' },
      { row: 2, text: '这里显示成就的具体描述。', size: 13, bold: false, tone: 'desc' }
    ],
    friend: [
      { row: 0, text: '好友加入游戏啦！', size: 14, bold: false, tone: 'title', glyph: 'bell' },
      { row: 1, text: '好友昵称', size: 14, bold: true, tone: 'title' },
      { row: 2, text: '在线玩家 2333 人 · 好友 6 人', size: 13, bold: false, tone: 'desc' }
    ],
    boot: [
      { row: 0, text: '游戏启动提示', size: 14, bold: false, tone: 'title' },
      { row: 1, text: '游戏名称', size: 14, bold: true, tone: 'title' },
      { row: 2, text: '2333 (6)', size: 14, bold: false, tone: 'title', dot: true }
    ]
  };

  M.doc = function () {
    return M.state.docs[M.state.templateId];
  };

  /* 通知窗口圆角：与实机一致的固定值（成就/好友/启动统一） */
  M.cornerRadius = function (doc) {
    return 30;
  };

  /* ---------- 版本与更新日志 ---------- */
  M.VERSION = '1.0.0';
  M.BILIBILI = 'https://space.bilibili.com/6683028';
  M.CHANGELOG = [
    {
      v: '1.0.0',
      date: '首个版本',
      items: [
        '三套模板：成就通知 1368×318（4 张一组）、好友通知 1368×318（2 张一组）、启动通知 1230×396（单张）',
        '图片导入后可直接拖动、缩放（可锁定宽高比，Shift 临时切换）、旋转，并支持图层拖动排序、混合模式与边缘淡出',
        '图层数据可复制 / 粘贴（Ctrl+C / Ctrl+V 粘贴为新图层，Ctrl+Shift+V 覆盖到选中的同类图层），可跨组内图片、跨模板',
        '渐变与纯色图层：内置左暗右亮 50% / 62% 等快速预设，新建图层自动编号',
        '贴边吸附：移动与缩放时自动对齐画布四边、中线与其他图层，并显示洋红对齐线',
        '参考线按程序坐标 ×3 精确换算，可叠加实机截图当参考图（不参与导出）',
        '按住空格拖动平移画布，滚轮缩放，支持适应窗口与 1:1 显示',
        '通知预览：按程序字体与颜色绘制奖杯、铃铛、在线人数绿点及示例文案',
        '组内图片可自由增删改名、同步到组内、一键清空',
        '扩图铺满：图片没盖住整张画布时，用智能延展 / 镜像延展 / 取色渐变三种方式补齐空白区域',
        '工程保存与打开（图片内嵌）、自动暂存、导出当前与导出本组'
      ]
    }
  ];

  M.ensureDoc = function (tplId) {
    if (!M.state.docs[tplId]) M.state.docs[tplId] = M.createDoc(tplId);
    return M.state.docs[tplId];
  };

  M.createDoc = function (tplId) {
    var tpl = M.templateById(tplId);
    return {
      tplId: tpl.id,
      w: tpl.w,
      h: tpl.h,
      bg: '#0a0b0f',
      slots: tpl.slots.map(function (s) {
        return { id: M.uid('sl'), key: s.key, label: s.label, file: s.file, layers: [] };
      }),
      overlay: { srcId: null, alpha: 0.45, visible: false }
    };
  };

  M.slot = function () {
    var doc = M.doc();
    if (!doc) return null;
    for (var i = 0; i < doc.slots.length; i++) {
      if (doc.slots[i].id === M.state.activeSlotId) return doc.slots[i];
    }
    M.state.activeSlotId = doc.slots[0].id;
    return doc.slots[0];
  };

  M.layer = function () {
    var slot = M.slot();
    if (!slot) return null;
    for (var i = 0; i < slot.layers.length; i++) {
      if (slot.layers[i].id === M.state.activeLayerId) return slot.layers[i];
    }
    return null;
  };

  M.imgOf = function (id) {
    return id ? M.state.images[id] || null : null;
  };

  /* ---------- 图层工厂 ---------- */
  M.makeImageLayer = function (rec, docOverride) {
    var doc = docOverride || M.doc();
    var k = Math.max(doc.w / rec.w, doc.h / rec.h);
    return {
      id: M.uid('ly'),
      type: 'image',
      name: rec.name || '图片',
      visible: true,
      opacity: 1,
      blend: 'normal',
      srcId: rec.id,
      x: doc.w / 2,
      y: doc.h / 2,
      sx: k,
      sy: k,
      rot: 0,
      flipX: false,
      flipY: false,
      fade: { edge: 'none', size: 30 },
      blur: 0,
      bright: 100,
      contrast: 100,
      saturate: 100
    };
  };

  M.makeGradientLayer = function (doc, overrides) {
    var g = {
      id: M.uid('ly'),
      type: 'gradient',
      name: '渐变',
      visible: true,
      opacity: 1,
      blend: 'normal',
      mode: 'linear',
      x1: 0,
      y1: 0,
      x2: doc.w,
      y2: 0,
      c1: { hex: '#000000', a: 0.9 },
      c2: { hex: '#000000', a: 0 },
      mid: 0.5
    };
    if (overrides) {
      for (var k in overrides) {
        if (Object.prototype.hasOwnProperty.call(overrides, k)) g[k] = overrides[k];
      }
    }
    return g;
  };

  M.makeSolidLayer = function (overrides) {
    var s = {
      id: M.uid('ly'),
      type: 'solid',
      name: '纯色',
      visible: true,
      opacity: 1,
      blend: 'normal',
      hex: '#000000',
      a: 0.35
    };
    if (overrides) {
      for (var k in overrides) {
        if (Object.prototype.hasOwnProperty.call(overrides, k)) s[k] = overrides[k];
      }
    }
    return s;
  };

  /* 新图层自动编号：渐变 1 / 渐变 2 / 纯色 1 … */
  M.nextLayerName = function (slot, base) {
    var max = 0;
    var re = new RegExp('^' + base + '\\s*(\\d+)$');
    var layers = (slot && slot.layers) || [];
    for (var i = 0; i < layers.length; i++) {
      var name = layers[i].name || '';
      var m = re.exec(name);
      if (m) max = Math.max(max, parseInt(m[1], 10));
      else if (name === base) max = Math.max(max, 1);
    }
    return base + ' ' + (max + 1);
  };

  M.cloneLayer = function (layer) {
    var c = JSON.parse(JSON.stringify(layer));
    c.id = M.uid('ly');
    if (c.type === 'image') c.name = layer.name;
    return c;
  };

  /* 新增渐变图层的默认配置：左暗右亮（A 100% 黑在画布 62% 处 → B 0% 在 A、原 B 的中点 81%） */
  M.defaultGradientConfig = function (doc) {
    return {
      mode: 'linear',
      blend: 'normal',
      opacity: 1,
      x1: Math.round(doc.w * 0.62),
      y1: 0,
      x2: Math.round(doc.w * 0.81),
      y2: 0,
      mid: 0.55,
      c1: { hex: '#000000', a: 1 },
      c2: { hex: '#000000', a: 0 }
    };
  };

  /* ---------- 渐变预设 ---------- */
  M.GRADIENT_PRESETS = [
    {
      name: '左侧压暗',
      apply: function (doc) {
        return {
          mode: 'linear', blend: 'normal', opacity: 1,
          x1: 0, y1: 0, x2: Math.round(doc.w * 0.62), y2: 0, mid: 0.5,
          c1: { hex: '#000000', a: 0.95 }, c2: { hex: '#000000', a: 0 }
        };
      }
    },
    {
      name: '右侧压暗',
      apply: function (doc) {
        return {
          mode: 'linear', blend: 'normal', opacity: 1,
          x1: doc.w, y1: 0, x2: Math.round(doc.w * 0.38), y2: 0, mid: 0.5,
          c1: { hex: '#000000', a: 0.95 }, c2: { hex: '#000000', a: 0 }
        };
      }
    },
    {
      name: '底部压暗',
      apply: function (doc) {
        return {
          mode: 'linear', blend: 'normal', opacity: 1,
          x1: 0, y1: doc.h, x2: 0, y2: Math.round(doc.h * 0.35), mid: 0.5,
          c1: { hex: '#000000', a: 0.8 }, c2: { hex: '#000000', a: 0 }
        };
      }
    },
    {
      name: '四周暗角',
      apply: function (doc) {
        return {
          mode: 'radial', blend: 'normal', opacity: 1,
          x1: Math.round(doc.w / 2), y1: Math.round(doc.h / 2),
          x2: Math.round(doc.w / 2) + Math.round(doc.w * 0.62), y2: Math.round(doc.h / 2),
          mid: 0.55,
          c1: { hex: '#000000', a: 0 }, c2: { hex: '#000000', a: 0.92 }
        };
      }
    },
    {
      name: '左暗右亮50%',
      apply: function (doc) {
        return {
          mode: 'linear', blend: 'normal', opacity: 1,
          x1: Math.round(doc.w / 2), y1: 0, x2: Math.round(doc.w * 0.75), y2: 0, mid: 0.55,
          c1: { hex: '#000000', a: 1 }, c2: { hex: '#000000', a: 0 }
        };
      }
    },
    {
      name: '左暗右亮62%',
      apply: function (doc) {
        return {
          mode: 'linear', blend: 'normal', opacity: 1,
          x1: Math.round(doc.w * 0.62), y1: 0, x2: Math.round(doc.w * 0.81), y2: 0, mid: 0.55,
          c1: { hex: '#000000', a: 1 }, c2: { hex: '#000000', a: 0 }
        };
      }
    }
  ];

  M.TINTS = [
    { name: '稀有 · 蓝', hex: '#3f8cff' },
    { name: '传说 · 橙', hex: '#ff8a3d' },
    { name: '圆满 · 金', hex: '#ffc94a' },
    { name: '普通 · 银', hex: '#cfd8e6' }
  ];

  /* ---------- 图片库 ---------- */
  M.addImageFromSrc = function (src, name) {
    return new Promise(function (resolve, reject) {
      var im = new Image();
      im.onload = function () {
        var rec = {
          id: M.uid('im'),
          el: im,
          src: src,
          w: im.naturalWidth || im.width,
          h: im.naturalHeight || im.height,
          name: name || '图片'
        };
        M.state.images[rec.id] = rec;
        resolve(rec);
      };
      im.onerror = function () {
        reject(new Error('图片解码失败'));
      };
      im.src = src;
    });
  };

  M.addImageFromFile = function (file) {
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onload = function () {
        var name = String(file.name || '图片').replace(/\.[^.]+$/, '');
        M.addImageFromSrc(fr.result, name).then(resolve, reject);
      };
      fr.onerror = function () {
        reject(new Error('读取失败：' + (file.name || '文件')));
      };
      fr.readAsDataURL(file);
    });
  };

  /* ---------- 撤销历史 ---------- */
  var hist = { undo: [], redo: [], pending: null };
  var MAX_HISTORY = 60;

  M.snapshot = function () {
    return JSON.stringify(M.state.docs);
  };

  M.beginEdit = function () {
    if (hist.pending === null) hist.pending = M.snapshot();
  };

  M.endEdit = function () {
    if (hist.pending === null) return false;
    var cur = M.snapshot();
    if (cur !== hist.pending) {
      hist.undo.push(hist.pending);
      if (hist.undo.length > MAX_HISTORY) hist.undo.shift();
      hist.redo.length = 0;
    }
    hist.pending = null;
    return cur !== hist.pending;
  };

  M.cancelEdit = function () {
    hist.pending = null;
  };

  M.undo = function () {
    if (!hist.undo.length) return false;
    var cur = M.snapshot();
    hist.redo.push(cur);
    M.state.docs = JSON.parse(hist.undo.pop());
    M.repairSelection();
    return true;
  };

  M.redo = function () {
    if (!hist.redo.length) return false;
    hist.undo.push(M.snapshot());
    M.state.docs = JSON.parse(hist.redo.pop());
    M.repairSelection();
    return true;
  };

  M.canUndo = function () {
    return hist.undo.length > 0;
  };

  M.canRedo = function () {
    return hist.redo.length > 0;
  };

  M.resetHistory = function () {
    hist.undo.length = 0;
    hist.redo.length = 0;
    hist.pending = null;
  };

  M.repairSelection = function () {
    M.ensureDoc(M.state.templateId);
    var doc = M.doc();
    var found = null;
    for (var i = 0; i < doc.slots.length; i++) {
      if (doc.slots[i].id === M.state.activeSlotId) found = doc.slots[i];
    }
    if (!found) {
      M.state.activeSlotId = doc.slots[0].id;
      M.state.activeLayerId = null;
      found = doc.slots[0];
    }
    var has = false;
    for (var j = 0; j < found.layers.length; j++) {
      if (found.layers[j].id === M.state.activeLayerId) has = true;
    }
    if (!has) M.state.activeLayerId = null;
  };
})();
