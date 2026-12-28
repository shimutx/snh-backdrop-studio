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

  /* ---------- 参考线（按程序实机渲染位置校准，画布为逻辑尺寸 ×3） ----------
     图标逻辑占用区为 (66,54) 210×210；不同系统缩放下程序会把图标矩形取整到整像素（右侧 / 下侧最多偏移 1 像素），
     这里取 100%~200% 缩放的最优折中位置 (+0.7px)，配合导出时向内补画 2px 防止漏光 / 偏移。
     文字行盒高 60：标题行整体上移 1px，其余两行按实机文字墨迹中心校准，使衬底 / 线条上下居中。 */
  M.GUIDES = {
    achievement: {
      note: '推荐画布尺寸 1368×318，程序支持自适应高 DPI，兼容 8K 屏幕。',
      icon: { x: 66.7, y: 54.7, w: 210, h: 210, round: false, label: '成就图标' },
      rows: [
        { x: 339, y: 61, w: 760, h: 60, label: '成就标题' },
        { x: 339, y: 143, w: 760, h: 60, label: '成就名称' },
        { x: 339, y: 215, w: 760, h: 60, label: '成就描述' }
      ]
    },
    friend: {
      note: '推荐画布尺寸 1368×318，程序支持自适应高 DPI，兼容 8K 屏幕。',
      icon: { x: 66.7, y: 54.7, w: 210, h: 210, round: false, label: '好友头像' },
      rows: [
        { x: 339, y: 62, w: 760, h: 60, label: '通知标题' },
        { x: 339, y: 143, w: 760, h: 60, label: '好友通知标题' },
        { x: 339, y: 215, w: 760, h: 60, label: '好友通知描述' }
      ]
    },
    boot: {
      note: '推荐画布尺寸 1230×396，程序支持自适应高 DPI，兼容 8K 屏幕。',
      icon: { x: 87, y: 87, w: 222, h: 222, round: true, label: '通知图标' },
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
        { key: 'online', label: '好友加入游戏', file: '好友_加入' },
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
    },
    {
      id: 'poster',
      label: '主题海报',
      short: '1920×1080',
      note: '封面',
      w: 1920,
      h: 1080,
      slots: [{ key: 'poster', label: '主题海报', file: '主题海报' }]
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

  // 解析图片图层的边缘淡出方向：四个方向可同时开启；旧数据仅记录 L.fade.edge 时仍兼容
  M.fadeSides = function (L) {
    var f = (L && L.fade) || {};
    var s = f.sides;
    var any = s && (s.left || s.right || s.top || s.bottom);
    if (any) return { left: !!s.left, right: !!s.right, top: !!s.top, bottom: !!s.bottom };
    var out = { left: false, right: false, top: false, bottom: false };
    if (f.edge && f.edge !== 'none' && out[f.edge] !== undefined) out[f.edge] = true;
    return out;
  };

  /* 图片蒙版预设：用笔刷 / 墨迹 / 撕纸 / 云雾形状把图片擦成透明，露出底层纯色或图片 */
  M.IMAGE_MASKS = [
    ['none', '无'],
    ['brush', '笔刷擦除'],
    ['spray', '喷溅雾化'],
    ['ink', '泼墨墨迹'],
    ['inkbleed', '墨染晕开'],
    ['drip', '墨滴流淌'],
    ['torn', '撕纸毛边'],
    ['deckle', '手工毛边'],
    ['diagonal', '斜向切边'],
    ['wave', '波浪边'],
    ['foam', '浪花'],
    ['sword', '剑影'],
    ['flame', '烈焰'],
    ['feather', '羽毛边'],
    ['petal', '花瓣边'],
    ['star', '星芒'],
    ['cloud', '云雾柔边'],
    ['fog', '浓雾渐隐'],
    ['smoke', '烟雾消散'],
    ['halftone', '网点溶解'],
    ['pixel', '像素溶解']
  ];
  M.IMAGE_MASK_EDGES = [
    ['left', '左侧擦除'],
    ['right', '右侧擦除'],
    ['top', '顶部擦除'],
    ['bottom', '底部擦除']
  ];
  M.emptyImageMask = function () {
    return { preset: 'none', edge: 'left', size: 42, offset: 0, feather: 30, rough: 55, seed: 7, invert: false, strokes: [] };
  };
  M.ensureImageMask = function (L) {
    if (!L.mask || typeof L.mask !== 'object') L.mask = M.emptyImageMask();
    var m = L.mask;
    var d = M.emptyImageMask();
    if (typeof m.preset !== 'string') m.preset = d.preset;
    if (typeof m.edge !== 'string') m.edge = d.edge;
    if (typeof m.size !== 'number' || !isFinite(m.size)) m.size = d.size;
    if (typeof m.offset !== 'number' || !isFinite(m.offset)) m.offset = d.offset;
    if (typeof m.feather !== 'number' || !isFinite(m.feather)) m.feather = d.feather;
    if (typeof m.rough !== 'number' || !isFinite(m.rough)) m.rough = d.rough;
    if (typeof m.seed !== 'number' || !isFinite(m.seed)) m.seed = d.seed;
    if (typeof m.invert !== 'boolean') m.invert = false;
    if (!Array.isArray(m.strokes)) m.strokes = [];
    return m;
  };

  // 图片蒙版图层：开启 asMask 的图片图层不再直接显示，而是用自身透明通道裁剪目标图片图层
  M.maskTargetOf = function (slot, maskLayer) {
    if (!slot || !maskLayer || maskLayer.type !== 'image' || !maskLayer.asMask) return null;
    var layers = slot.layers || [];
    var i = layers.indexOf(maskLayer);
    if (i < 0) return null;
    var tid = maskLayer.maskTargetId || '';
    if (tid) {
      for (var k = 0; k < layers.length; k++) {
        var t = layers[k];
        if (t && t.id === tid && t !== maskLayer && t.type === 'image' && !t.asMask) return t;
      }
    }
    for (var j = i - 1; j >= 0; j--) {
      var b = layers[j];
      if (b && b.type === 'image' && !b.asMask) return b;
    }
    return null;
  };
  M.maskLayersFor = function (slot, target) {
    var out = [];
    if (!slot || !target || !slot.layers) return out;
    for (var i = 0; i < slot.layers.length; i++) {
      var L = slot.layers[i];
      if (L && L.type === 'image' && L.asMask && L.visible !== false && M.maskTargetOf(slot, L) === target) out.push(L);
    }
    return out;
  };

  /* ---------- 状态 ---------- */
  M.state = {
    templateId: 'achievement',
    docs: {},          // templateId -> doc
    images: {},        // imageId -> { id, el, src, w, h, name }
    activeSlotId: null,
    activeLayerId: null,
    selectedLayerIds: [],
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
      { row: 0, text: '游玩进度 60%', size: 14, bold: false, tone: 'title' },
      { row: 1, text: '游戏名称', size: 14, bold: true, tone: 'title' },
      { row: 2, text: '2333 (6)', size: 14, bold: false, tone: 'title', dot: true }
    ]
  };

  /* 每张通知图对应的默认文案：成就按稀有度、好友按加入 / 退出区分 */
  M.PREVIEW_TEXTS = {
    achievement: {
      normal: ['解锁成就！', '成就名称', '这里显示成就的具体描述。'],
      rare: ['解锁稀有成就！', '稀有成就名称', '这里显示稀有成就的具体描述。'],
      legend: ['解锁传说成就！', '传说成就名称', '这里显示传说成就的具体描述。'],
      complete: ['全成就达成！', '最终成就名称', '这里显示最终成就的具体描述。']
    },
    friend: {
      online: ['好友加入游戏啦！', '好友昵称', '在线玩家 2333 人 · 好友 6 人'],
      offline: ['好友退出游戏！', '好友昵称', '在线玩家 2333 人 · 好友 5 人']
    },
    boot: {
      boot: ['游玩进度 60%', '游戏名称', '2333 (6)']
    }
  };

  /* ---------- 配置成就：预览通知 / 通知图的图标与三行文字 ---------- */
  M.defaultAchievements = function () {
    var slots = {};
    ['achievement', 'friend', 'boot'].forEach(function (tplId) {
      var base = M.PREVIEW_TEXTS[tplId];
      Object.keys(base).forEach(function (key) {
        slots[key] = { pick: -1, title: base[key][0], name: base[key][1], desc: base[key][2], iconSrc: '' };
      });
    });
    return { appid: '', list: [], slots: slots };
  };

  // 兼容旧工程 / 缺字段的配置对象
  M.normalizeAchievements = function (raw) {
    var def = M.defaultAchievements();
    if (!raw || typeof raw !== 'object') return def;
    if (raw.appid !== undefined && raw.appid !== null) def.appid = String(raw.appid);
    if (Array.isArray(raw.list)) {
      for (var i = 0; i < raw.list.length && i < 500; i++) {
        var a = raw.list[i] || {};
        def.list.push({
          id: String(a.id !== undefined ? a.id : (a.name || '')),
          displayName: String(a.displayName !== undefined ? a.displayName : (a.name || '')),
          desc: String(a.desc !== undefined ? a.desc : ''),
          iconUrl: typeof a.iconUrl === 'string' ? a.iconUrl : '',
          percent: typeof a.percent === 'number' ? a.percent : null
        });
      }
    }
    if (raw.slots && typeof raw.slots === 'object') {
      Object.keys(def.slots).forEach(function (key) {
        var src = raw.slots[key];
        if (!src || typeof src !== 'object') return;
        var dst = def.slots[key];
        if (typeof src.title === 'string') dst.title = src.title;
        if (typeof src.name === 'string') dst.name = src.name;
        if (typeof src.desc === 'string') dst.desc = src.desc;
        if (typeof src.iconSrc === 'string') dst.iconSrc = src.iconSrc;
        if (typeof src.pick === 'number' && isFinite(src.pick)) dst.pick = Math.floor(src.pick);
      });
    }
    return def;
  };

  M.state.achievements = M.defaultAchievements();

  // 取某张通知图的文案（优先使用「配置成就」里对应槽位的自定义文字；未知槽位回退到该模板第一组）
  M.previewTexts = function (tplId, slotKey) {
    var ac = M.state.achievements;
    var m = M.PREVIEW_TEXTS[tplId];
    var key = slotKey;
    if (ac && ac.slots) {
      if (!key || !ac.slots[key]) {
        if (m) {
          var ks = Object.keys(m);
          if (ks.length) key = ks[0];
        }
      }
      if (key && ac.slots[key]) {
        var sc = ac.slots[key];
        return [sc.title || '', sc.name || '', sc.desc || ''];
      }
    }
    if (!m) return null;
    var t = m[slotKey];
    if (!t) {
      var keys = Object.keys(m);
      t = keys.length ? m[keys[0]] : null;
    }
    return t ? t.slice() : null;
  };

  // 某张成就通知自定义图标的图片记录（未上传则返回 null，绘制时回退占位图标）
  M.achIconRec = function (slotKey) {
    var ac = M.state.achievements;
    if (!ac || !ac.slots || !slotKey) return null;
    var sc = ac.slots[slotKey];
    if (!sc || !sc.iconSrc) return null;
    return M.imgOf(sc.iconSrc);
  };

  // 合并掉落文字样式与文案，得到最终绘制用的三行内容（texts 可自定义）
  M.previewRows = function (tplId, slotKey, texts) {
    var base = M.PREVIEW[tplId];
    if (!base) return null;
    var defs = texts || M.previewTexts(tplId, slotKey);
    return base.map(function (item, i) {
      var row = {};
      for (var k in item) {
        if (Object.prototype.hasOwnProperty.call(item, k)) row[k] = item[k];
      }
      if (defs && defs[i] !== undefined) row.text = defs[i];
      return row;
    });
  };

  M.doc = function () {
    return M.state.docs[M.state.templateId];
  };

  /* 通知窗口圆角：与实机一致的固定值（成就/好友/启动统一）；主题海报为普通图片，四角保持直角 */
  M.cornerRadius = function (doc) {
    return doc && doc.tplId === 'poster' ? 0 : 30;
  };

  /* ---------- 版本与更新日志 ---------- */
  M.VERSION = '1.8.0';
  M.BILIBILI = 'https://space.bilibili.com/6683028';
  M.CHANGELOG = [
    {
      v: '1.8.0',
      date: '2026-12-28',
      items: [
        '图片图层新增「作为图片蒙版」开关：开启后该图片图层变成蒙版，用自身透明通道裁剪目标图片（不透明处显示、透明处隐藏），默认作用于下方最近的图片图层并可指定目标；支持反向（只在透明处显示），可像普通图片一样移动 / 缩放 / 旋转蒙版来调整遮挡范围，并随工程保存',
        '首次使用新增新手引导（仅首次显示、不重复打扰），「关于」中可随时重新观看；图片图层「调整」新增圆角裁切',
        '吸附增强：拖动 / 缩放时同时吸附参考位（图标与文字框），并支持两侧等距居中吸附；按住 Alt 临时关闭吸附',
        '图层管理：图层列表支持右键菜单（复制 / 粘贴 / 原地复制 / 删除 / 锁定 / 显示隐藏 / 不同步 / 转为蒙版），可给图层设置颜色标签；选中作为蒙版的图片图层时画布会半透明显示蒙版轮廓',
        '容错与性能保护：自动暂存失败、图片读取失败、主题包导出失败会给出明确原因与建议；历史快照占用过大时自动清理较早快照，大工程 / 大图会提示性能风险'
      ]
    },
    {
      v: '1.7.0',
      date: '2026-12-25',
      items: [
        '新增图层分组：可拖放图层移入 / 移出分组，组内图层连续不穿插并一体化包裹显示',
        '分组支持展开 / 收起、整组拖动切换图层顺序、整组「可视 / 隐藏」，可在右侧操作栏重命名分组',
        '多选含锁定图层也可编组；对齐 / 等距分布遇到锁定图层会提示先解锁',
        '图片图层新增 20 种预设蒙版（笔刷、泼墨、撕纸、剑影、烈焰、羽毛、花瓣、星芒、云雾、网点等），支持擦除方向 / 范围 / 位置 / 羽化 / 粗糙强度调节、反转与重置、换一组笔触，并可在画布上局部补刷擦除或恢复保留',
        '新增历史版本快照：自动记录编辑步骤，可回退到旧版本并支持重做'
      ]
    },
    {
      v: '1.6.0',
      date: '2026-12-24',
      items: [
        '图层添加按钮改为四列布局，图片 / 通知图按钮用柔和底色区分',
        '边框移除「切角」并重新加入「底座」，底座造型更宽更扁，默认粗细 10 对齐原先 30 的体量；衬底新增切角、斜切、描边 3 种样式',
        '氛围图层扩展至 18 种样式，新增气泡、花雨、闪电、镜头光晕、萤火、水光、飘雪，优化光雨可见度并改为正角度默认；支持拖动 / 方向键调整位置，光带 / 星轨 / 光雨支持角度调节',
        '装饰图层扩展至 21 种样式，新增樱花角、枝叶角、竹影边、祥云角、盘龙角、星芒角、月牙边、雪花边、水晶角、徽章中饰；新增「圆角适配」与四角独立开关',
        '线条图层移除「珠链」「圆点」，新增「光尘」「萤火」',
        '新增「自定义素材」装饰边框：支持四角 / 四边 / 可选中饰素材、实时预览与背景切换、四边中线，以及配置导入导出与示例',
        '预览通知标题图标改用 SNH 主程序原图的奖杯 / 铃铛图标'
      ]
    },
    {
      v: '1.5.0',
      date: '2026-12-22',
      items: [
        '主题简介支持回车换行并在打包时自动转换为主程序识别的 \\n 换行，新增「工程名填入简介」快捷按钮',
        '多选图层支持一次复制并粘贴全部图层，Ctrl+Shift+V 可批量覆盖选中的同类图层',
        '边框样式调整：移除双框、三线、珠链、光环、投影，新增包角、浮雕、极光、幻彩、霞光，并按效果归类排序',
        '虚线与点线边框四角更规整：虚线四角连续，点线四角带圆点',
        '开启「预览通知」时，取色吸管可拾取预览文字与图标的颜色',
        '配置成就、导出主题包弹窗高度与关于页统一；关闭 / 刷新页面不再弹出未保存确认'
      ]
    },
    {
      v: '1.4.0',
      date: '2026-12-21',
      items: [
        '成就稀有度新增「按排名判定」并默认开启（SNH主程序需1.3.1版本或以上才支持），标题旁新增 ? 悬浮说明',
        '自动获取成就改用更稳定的公共代理，回退超时缩短为 8 秒',
        '边框图层预设配色 / 选色 / 输入颜色时隐藏画布操作点，新建边框默认粗细改为 10',
        '全面自动保存：工程命名、模板与工具切换、当前选中项、主题包配置等均即时暂存，刷新或重新打开不丢失',
        '大图工程自动暂存改用 IndexedDB 存储，避免 localStorage 容量不足导致整个工程无法保存'
      ]
    },
    {
      v: '1.3.0',
      date: '2026-12-20',
      items: [
        '多选图层支持 Delete 批量删除，多选图片图层支持「合并图片」',
        '导出主题包配置、预览通知与参考线状态随工程保存并在打开工程时恢复',
        '边框样式调整：星饰替换为「流光」，修复虹彩中间白线，双框更贴合且改粗自动向外扩展',
        '边框 / 线条新增四种成就稀有度快捷配色并精简色板，新增图层默认使用第一个配色',
        '导出主题包新增成就稀有度可视化设置与还原按钮，按解锁率提示可能无法触发的稀有度，导出前确认',
        '通知设置的开关选项合并为一行；新增「使用工程名称」按钮（保留「成就 / 好友 / 启动」前缀）',
        '配置成就新增「自动获取成就」，优先通过公共代理直接获取并导入成就列表，失败仍可手动粘贴'
      ]
    },
    {
      v: '1.2.0',
      date: '2026-12-19',
      items: [
        '组内图片支持拖动排序与批量重命名（可指定起始序号），右侧可编辑名称 / 导出文件名并支持「同步名称」',
        '新增独立「不同步」锁：同步到组内时保留各图专属图层，当前图设为不同步的图层不会复制出去',
        '画布操作移至右侧并改为每张组内图片独立设置尺寸 / 底色，支持恢复模板默认尺寸与 HEX 直接输入；小于画布的图片默认原始居中',
        '同步到组内会同步画布尺寸与底色，存在非默认尺寸时列出对应图片名称并确认；优化图层行按钮顺序、间距与图标对齐',
        '顶栏居中新增工程名称，双击可重命名；保存工程使用该名称，修改后同步作为网页标题前缀（默认名称时不改标题）'
      ]
    },
    {
      v: '1.1.0',
      date: '2026-12-18',
      items: [
        '线条新增「左实右隐」「右实左隐」「渐隐虚线」三种样式',
        '支持方向键微调选中图层，吸管取色点也可用方向键微调',
        '主题海报通知图新增边缘线选项',
        '新增配置成就：粘贴成就 JSON，配置成就 / 好友 / 启动通知的图标与文案',
        '新增导出主题包：支持成就 / 好友 / 启动三套主题，可自定义 template.json 并随游戏切换',
        '组内图片支持批量重命名，背景文件名可修改并同步到组',
        '校准参考线与边框贴合，优化导出背景的防漏光处理，画布预览文字位置与实机一致'
      ]
    },
    {
      v: '1.0.0',
      date: '2026-12-16',
      items: [
        '四套模板：成就通知、好友通知、启动通知，以及 1920×1080 的主题海报（封面）',
        '主题海报：可加入做好的通知图（可选预览文字与图标、默认 44% 缩放、可选边缘线、每组支持全部添加紧贴排列），并自定义通知文案',
        '图层编辑：图片导入、拖动、缩放、旋转、混合、边缘淡出，支持锁定、Ctrl / Shift 多选整体操作与复制粘贴',
        '装饰与文字：渐变 / 纯色、21 种边框、18 种线条、9 种文字衬底，以及可编辑内容 / 字号 / 字体 / 颜色 / 对齐的文字图层',
        '辅助工具：参考线与参考图、通知预览、扩图铺满、画布平移缩放',
        '工程与导出：自动暂存、工程保存 / 打开（图片内嵌）、导出当前图片或整组'
      ]
    }
  ];

  M.DEFAULT_BG = '#0a0b0f';

  /* 兼容旧工程：旧版画布尺寸 / 底色在 doc 上共享，迁移为每张组内图片各自保存 */
  M.normalizeDoc = function (doc) {
    if (!doc) return doc;
    var tpl = M.templateById(doc.tplId);
    if (typeof doc.w !== 'number' || !doc.w) doc.w = tpl.w;
    if (typeof doc.h !== 'number' || !doc.h) doc.h = tpl.h;
    if (!doc.bg) doc.bg = M.DEFAULT_BG;
    (doc.slots || []).forEach(function (s) {
      if (typeof s.w !== 'number' || !s.w) s.w = doc.w;
      if (typeof s.h !== 'number' || !s.h) s.h = doc.h;
      if (!s.bg) s.bg = doc.bg;
    });
    return doc;
  };

  M.normalizeAllDocs = function () {
    Object.keys(M.state.docs || {}).forEach(function (id) {
      M.normalizeDoc(M.state.docs[id]);
    });
  };

  /* 某张组内图片对应的画布参数（w / h / bg）；基于 doc 继承其余字段，不复制 slots 引用 */
  M.canvasDoc = function (slot, doc) {
    doc = doc || M.doc();
    if (!doc) return doc;
    if (!slot) slot = M.slot();
    if (!slot) return doc;
    var w = Number(slot.w) || doc.w;
    var h = Number(slot.h) || doc.h;
    var bg = slot.bg || doc.bg;
    if (w === doc.w && h === doc.h && bg === doc.bg) return doc;
    var out = Object.create(doc);
    out.w = w;
    out.h = h;
    out.bg = bg;
    return out;
  };

  M.activeCanvas = function () {
    return M.canvasDoc(M.slot(), M.doc());
  };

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
      bg: M.DEFAULT_BG,
      slots: tpl.slots.map(function (s) {
        return {
          id: M.uid('sl'), key: s.key, label: s.label, file: s.file,
          w: tpl.w, h: tpl.h, bg: M.DEFAULT_BG, layers: []
        };
      })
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

  /* 当前选中的所有图层（按图层叠放顺序返回） */
  M.selectedLayers = function () {
    var slot = M.slot();
    if (!slot) return [];
    var ids = M.state.selectedLayerIds || [];
    var out = [];
    for (var i = 0; i < slot.layers.length; i++) {
      if (ids.indexOf(slot.layers[i].id) >= 0) out.push(slot.layers[i]);
    }
    return out;
  };

  M.imgOf = function (id) {
    return id ? M.state.images[id] || null : null;
  };

  /* ---------- 图层工厂 ---------- */
  M.makeImageLayer = function (rec, docOverride) {
    var doc = docOverride || M.activeCanvas();
    // 图片原本就小于等于画布时保持原始像素并居中；否则按「填充」铺满画布
    var fitsOriginal = rec.w <= doc.w && rec.h <= doc.h;
    var k = fitsOriginal ? 1 : Math.max(doc.w / rec.w, doc.h / rec.h);
    return {
      id: M.uid('ly'),
      type: 'image',
      name: rec.name || '图片',
      visible: true,
      locked: false,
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
      fade: { edge: 'none', size: 30, sides: { left: false, right: false, top: false, bottom: false } },
      mask: M.emptyImageMask(),
      asMask: false,
      maskInvert: false,
      maskTargetId: '',
      blur: 0,
      bright: 100,
      contrast: 100,
      saturate: 100,
      hue: 0,
      grain: 0,
      vignette: 0,
      radius: 0
    };
  };

  M.makeGradientLayer = function (doc, overrides) {
    var g = {
      id: M.uid('ly'),
      type: 'gradient',
      name: '渐变',
      visible: true,
      locked: false,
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
      locked: false,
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

  /* ---------- 边框图层 ---------- */
  M.BORDER_STYLES = [
    ['solid', '实线'],
    ['double', '双线'],
    ['dashed', '虚线'],
    ['dotted', '点线'],
    ['stripes', '斜纹'],
    ['gradient', '渐变'],
    ['glow', '外发光'],
    ['inner', '柔光'],
    ['neon', '霓虹'],
    ['sheen', '流光'],
    ['bevel', '立体'],
    ['relief', '浮雕'],
    ['pedestal', '底座'],
    ['corners', '角框'],
    ['cornerTabs', '包角'],
    ['ornate', '花饰'],
    ['sparkle', '星芒'],
    ['aurora', '极光'],
    ['holo', '幻彩'],
    ['sunset', '霞光'],
    ['rainbow', '虹彩']
  ];

  // 边框 / 线条快速配色：最前面四项为成就四种稀有度（取自游戏内稀有度标识配色）
  M.BORDER_COLORS = [
    { name: '普通成就 · 青', hex: '#2cc7d8' },
    { name: '稀有成就 · 紫', hex: '#9b55e6' },
    { name: '传说成就 · 橙', hex: '#ff8a1f' },
    { name: '圆满通关 · 蓝', hex: '#2f8cff' },
    { name: '金色', hex: '#ffc94a' },
    { name: '银灰', hex: '#cfd8e6' },
    { name: '翠玉 · 绿', hex: '#38d98f' },
    { name: '限定 · 粉', hex: '#ff5fa2' },
    { name: '神话 · 红', hex: '#ff4d5a' },
    { name: '古铜 · 铜', hex: '#c08a52' }
  ];

  // 新增边框 / 线条时的默认主色 = 快捷配色第一项（普通成就 · 青）
  M.borderDefaultHex = function () {
    return M.BORDER_COLORS[0].hex;
  };

  // 贴合图标：描边内缘正好贴住程序实际图标区域，线宽全部落在图标外侧
  M.fitBorderToIcon = function (L, doc) {
    var ic = (M.GUIDES[doc.tplId] || M.GUIDES.achievement).icon;
    var t = Math.max(1, Number(L.thick) || 8);
    L.x = ic.x + ic.w / 2;
    L.y = ic.y + ic.h / 2;
    L.w = ic.w + t;
    L.h = ic.h + t;
    if (ic.round) L.shape = 'circle';
    else if (L.shape === 'circle') L.shape = 'rect';
    return L;
  };

  // 判断边框是否处于「贴合图标」状态（内缘与图标参考位重合，兼容旧工程 1~2px 误差）
  M.borderFitsIcon = function (L, doc) {
    if (!L || L.type !== 'border') return false;
    var ic = (M.GUIDES[doc.tplId] || M.GUIDES.achievement).icon;
    if (!ic) return false;
    var t = L.thick === undefined ? 8 : Number(L.thick);
    var w = Number(L.w) || 0;
    var h = Number(L.h) || 0;
    var x = Number(L.x) || 0;
    var y = Number(L.y) || 0;
    var ix = x - w / 2 + t / 2;
    var iy = y - h / 2 + t / 2;
    return Math.abs(ix - ic.x) <= 2.5 && Math.abs(iy - ic.y) <= 2.5 &&
      Math.abs((w - t) - ic.w) <= 2.5 && Math.abs((h - t) - ic.h) <= 2.5;
  };

  // 只居中到图标中心，不改动当前大小（改完大小后用来重新对齐）
  M.centerBorderOnIcon = function (L, doc) {
    var ic = (M.GUIDES[doc.tplId] || M.GUIDES.achievement).icon;
    L.x = ic.x + ic.w / 2;
    L.y = ic.y + ic.h / 2;
    return L;
  };

  M.makeBorderLayer = function (doc, slotKey, overrides) {
    var b = {
      id: M.uid('ly'),
      type: 'border',
      name: '边框',
      visible: true,
      locked: false,
      opacity: 1,
      blend: 'normal',
      style: 'solid',
      shape: 'rect',
      radius: 18,
      x: 0,
      y: 0,
      w: 10,
      h: 10,
      thick: 10,
      glow: 12,
      lockRatio: true,
      hex: M.borderDefaultHex(slotKey),
      hex2: '#ffffff'
    };
    M.fitBorderToIcon(b, doc);
    if (overrides) {
      for (var k in overrides) {
        if (Object.prototype.hasOwnProperty.call(overrides, k)) b[k] = overrides[k];
      }
    }
    return b;
  };

  /* ---------- 线条图层：文字下方的小装饰 ---------- */
  M.LINE_STYLES = [
    ['solid', '实线'],
    ['gradient', '渐变'],
    ['taper', '渐隐'],
    ['double', '双线'],
    ['dashed', '虚线'],
    ['dotted', '点线'],
    ['glow', '发光'],
    ['neon', '霓虹'],
    ['star', '星饰'],
    ['ends', '端饰'],
    ['wave', '波浪'],
    ['hooks', '端钩'],
    ['fadeLeft', '左实右隐'],
    ['fadeRight', '右实左隐'],
    ['fadedash', '渐隐虚线'],
    ['fireflies', '萤火'],
    ['sparkdust', '光尘'],
    ['rainbow', '虹彩']
  ];

  // 把线条放到第 idx 行文字下方，左对齐这一行的起始位置（保持用户设定的长度不变）
  // 纵向：有下一行时放在两行之间的空隙正中，最后一行放在行下方 8px
  M.fitLineToRow = function (L, doc, idx) {
    var g = M.GUIDES[doc.tplId] || M.GUIDES.achievement;
    var row = g.rows[idx] || g.rows[0];
    var len = Math.max(8, Number(L.w) || 400);
    L.w = len;
    L.x = row.x + len / 2;
    var bottom = row.y + row.h;
    var next = g.rows[idx + 1];
    var ch = (doc && Number(doc.h)) || 318;
    L.y = Math.min(ch - 4, next ? (bottom + next.y) / 2 : bottom + 8);
    return L;
  };

  M.makeLineLayer = function (doc, overrides) {
    var l = {
      id: M.uid('ly'),
      type: 'line',
      name: '线条',
      visible: true,
      locked: false,
      opacity: 1,
      blend: 'normal',
      style: 'solid',
      x: 0,
      y: 0,
      w: 700,
      thick: 4,
      glow: 8,
      hex: M.borderDefaultHex(),
      hex2: '#ffffff'
    };
    M.fitLineToRow(l, doc, 0);
    if (overrides) {
      for (var k in overrides) {
        if (Object.prototype.hasOwnProperty.call(overrides, k)) l[k] = overrides[k];
      }
    }
    return l;
  };

  /* ---------- 衬底图层：放在文字背后的底色 / 渐隐底板，保证白字可读 ---------- */
  M.BACKDROP_STYLES = [
    ['solid', '纯色'],
    ['fade', '两端渐隐'],
    ['left', '左实右隐'],
    ['right', '右实左隐'],
    ['down', '上实下隐'],
    ['up', '下实上隐'],
    ['radial', '径向柔化'],
    ['glass', '毛玻璃'],
    ['soft', '柔边'],
    ['cut', '切角'],
    ['slant', '斜切'],
    ['outline', '描边']
  ];

  // 衬底专用深色配色：第一项墨黑为默认色
  M.BACKDROP_COLORS = [
    { name: '墨黑', hex: '#0a0b0f' },
    { name: '深海蓝', hex: '#0e1f45' },
    { name: '午夜紫', hex: '#23124d' },
    { name: '墨绿', hex: '#0c2e24' },
    { name: '酒红', hex: '#3a0d1c' },
    { name: '深棕', hex: '#2c1a0c' },
    { name: '石板灰', hex: '#20242e' },
    { name: '暗青', hex: '#082c36' }
  ];

  // 新建衬底时左边缘比文字起点多留 12px，让文字到衬底左缘的距离与上下留白一致
  M.BACKDROP_PAD = 12;

  // 把衬底对齐到第 idx 行文字背后：左边缘固定在文字起点左侧 PAD 处，垂直居中（保留当前大小，只移动位置）
  M.fitBackdropToRow = function (L, doc, idx) {
    var g = M.GUIDES[doc.tplId] || M.GUIDES.achievement;
    var row = g.rows[idx] || g.rows[0];
    var w = Math.max(4, Number(L.w) || 700);
    L.x = row.x - M.BACKDROP_PAD + w / 2;
    L.y = row.y + row.h / 2;
    return L;
  };

  M.makeBackdropLayer = function (doc, overrides) {
    var g = M.GUIDES[doc.tplId] || M.GUIDES.achievement;
    var row0 = g.rows[0];
    var b = {
      id: M.uid('ly'),
      type: 'backdrop',
      name: '衬底',
      visible: true,
      locked: false,
      opacity: 1,
      blend: 'normal',
      style: 'left',
      x: 0,
      y: 0,
      w: 700,
      h: row0.h,
      radius: 10,
      a: 0.65,
      blur: 10,
      lockRatio: false,
      hex: M.BACKDROP_COLORS[0].hex
    };
    M.fitBackdropToRow(b, doc, 0);
    if (overrides) {
      for (var k in overrides) {
        if (Object.prototype.hasOwnProperty.call(overrides, k)) b[k] = overrides[k];
      }
    }
    return b;
  };

  /* ---------- 装饰图层：沿背景四周绘制边框纹样 ---------- */
  M.DECO_STYLES = [
    ['frame', '双线框'],
    ['flourish', '卷草角'],
    ['vine', '藤蔓花边'],
    ['burst', '放射角'],
    ['gem', '菱纹中饰'],
    ['crest', '徽章中饰'],
    ['chamfer', '切角框'],
    ['filigree', '全周花边'],
    ['celtic', '回纹结'],
    ['glowline', '流光边'],
    ['ribbon', '丝带边'],
    ['sakura', '樱花角'],
    ['leaf', '枝叶角'],
    ['bamboo', '竹影边'],
    ['cloud', '祥云角'],
    ['dragon', '盘龙角'],
    ['star', '星芒角'],
    ['moon', '月牙边'],
    ['snow', '雪花边'],
    ['crystal', '水晶角'],
    ['custom', '自定义素材']
  ];

  // 自定义素材边框默认参数
  M.decoCustomLinesDefaults = function () {
    return { enabled: false, top: true, bottom: true, left: true, right: true, thickness: 2, length: 200, offset: 0, color: '' };
  };

  M.decoCustomDefaults = function () {
    return { cornerSize: 72, edgeThickness: 12, centerSize: 36, roles: {}, lines: M.decoCustomLinesDefaults() };
  };

  // 确保装饰图层拥有完整的自定义素材边框配置
  M.ensureDecoCustom = function (L) {
    if (!L.custom || typeof L.custom !== 'object') L.custom = M.decoCustomDefaults();
    var c = L.custom;
    if (!c.roles || typeof c.roles !== 'object') c.roles = {};
    if (typeof c.cornerSize !== 'number' || !isFinite(c.cornerSize)) c.cornerSize = 72;
    if (typeof c.edgeThickness !== 'number' || !isFinite(c.edgeThickness)) c.edgeThickness = 12;
    if (typeof c.centerSize !== 'number' || !isFinite(c.centerSize)) c.centerSize = 36;
    if (!c.lines || typeof c.lines !== 'object') c.lines = M.decoCustomLinesDefaults();
    var ln = c.lines;
    var ld = M.decoCustomLinesDefaults();
    if (typeof ln.enabled !== 'boolean') ln.enabled = ld.enabled;
    if (typeof ln.top !== 'boolean') ln.top = ld.top;
    if (typeof ln.bottom !== 'boolean') ln.bottom = ld.bottom;
    if (typeof ln.left !== 'boolean') ln.left = ld.left;
    if (typeof ln.right !== 'boolean') ln.right = ld.right;
    if (typeof ln.thickness !== 'number' || !isFinite(ln.thickness)) ln.thickness = ld.thickness;
    if (typeof ln.length !== 'number' || !isFinite(ln.length)) ln.length = ld.length;
    if (typeof ln.offset !== 'number' || !isFinite(ln.offset)) ln.offset = ld.offset;
    if (typeof ln.color !== 'string') ln.color = '';
    return c;
  };

  // 自定义素材槽位默认值
  M.emptyDecoCustomRole = function () {
    return { imgId: '', name: '', flipX: false, flipY: false, repeat: true };
  };

  // 装饰角饰四角开关：返回 [左上, 右上, 左下, 右下] 的 0/1 状态，兼容旧值 4 / diag / diag2
  M.decoCornerState = function (c) {
    if (c === 'diag') return [1, 0, 0, 1];
    if (c === 'diag2') return [0, 1, 1, 0];
    if (typeof c === 'string' && /^[01]{4}$/.test(c)) {
      return [Number(c.charAt(0)), Number(c.charAt(1)), Number(c.charAt(2)), Number(c.charAt(3))];
    }
    return [1, 1, 1, 1];
  };

  M.makeDecoLayer = function (doc, overrides) {
    var d = {
      id: M.uid('ly'),
      type: 'deco',
      name: '装饰',
      visible: true,
      locked: false,
      opacity: 1,
      blend: 'normal',
      style: 'frame',
      hex: '#d8b36a',
      hex2: '#f4e2b0',
      thick: 3,
      size: 42,
      inset: 12,
      corners: '4',
      round: true,
      glow: 6,
      custom: M.decoCustomDefaults()
    };
    if (overrides) {
      for (var k in overrides) {
        if (Object.prototype.hasOwnProperty.call(overrides, k)) d[k] = overrides[k];
      }
    }
    return d;
  };

  /* ---------- 氛围装饰图层：全画布光效 / 颗粒 / 自然天气 ---------- */
  M.ATMOS_STYLES = [
    ['bokeh', '光斑'],
    ['dust', '星尘'],
    ['beam', '光带'],
    ['vignette', '暗角'],
    ['glow', '柔光'],
    ['grid', '光格'],
    ['rings', '光环'],
    ['streaks', '星轨'],
    ['aurora', '极光'],
    ['nebula', '星云'],
    ['snowfall', '飘雪'],
    ['rain', '光雨'],
    ['bubbles', '气泡'],
    ['petals', '花雨'],
    ['lightning', '闪电'],
    ['lens', '镜头光晕'],
    ['fireflies', '萤火'],
    ['caustics', '水光']
  ];

  M.makeAtmosLayer = function (doc, overrides) {
    var a = {
      id: M.uid('ly'),
      type: 'atmos',
      name: '氛围',
      visible: true,
      locked: false,
      opacity: 1,
      blend: 'normal',
      style: 'bokeh',
      hex: M.borderDefaultHex(),
      hex2: '#ffffff',
      density: 55,
      size: 50,
      angle: -32,
      x: 0,
      y: 0,
      seed: 20261224
    };
    if (overrides) {
      for (var k in overrides) {
        if (Object.prototype.hasOwnProperty.call(overrides, k)) a[k] = overrides[k];
      }
    }
    // 光雨默认角度为正数（78°），其他需要角度的样式保持 -32°
    if (a.style === 'rain' && (a.angle === undefined || Number(a.angle) === -32)) a.angle = 78;
    return a;
  };

  /* ---------- 文字图层 ---------- */
  M.TEXT_FONTS = [
    ['sans', '黑体'],
    ['yahei', '微软雅黑'],
    ['serif', '宋体'],
    ['kaiti', '楷体'],
    ['fangsong', '仿宋'],
    ['deng', '等线'],
    ['youyuan', '幼圆'],
    ['lishu', '隶书']
  ];

  M.TEXT_COLORS = [
    { name: '白色', hex: '#ffffff' },
    { name: '浅灰', hex: '#d8dee9' },
    { name: '稀有 · 蓝', hex: '#3f8cff' },
    { name: '传说 · 橙', hex: '#ff8a3d' },
    { name: '圆满 · 金', hex: '#ffc94a' },
    { name: '翠玉 · 绿', hex: '#38d98f' },
    { name: '限定 · 粉', hex: '#ff5fa2' },
    { name: '神话 · 红', hex: '#ff4d5a' }
  ];

  M.STROKE_COLORS = [
    { name: '黑色', hex: '#000000' },
    { name: '深灰', hex: '#1c1f26' },
    { name: '深蓝', hex: '#10204a' },
    { name: '深紫', hex: '#26123f' },
    { name: '深褐', hex: '#3a2414' },
    { name: '深红', hex: '#4a0f1b' },
    { name: '白色', hex: '#ffffff' },
    { name: '金色', hex: '#ffd166' }
  ];

  M.makeTextLayer = function (doc, overrides) {
    var poster = doc && doc.tplId === 'poster';
    var t = {
      id: M.uid('ly'),
      type: 'text',
      name: '文字',
      visible: true,
      locked: false,
      opacity: 1,
      blend: 'normal',
      x: doc ? doc.w / 2 : 400,
      y: doc ? doc.h / 2 : 100,
      text: '输入文字',
      size: poster ? 72 : 40,
      font: 'sans',
      bold: true,
      italic: false,
      align: 'center',
      lineH: 1.25,
      color: '#ffffff',
      stroke: true,
      strokeW: 6,
      strokeColor: '#000000',
      rot: 0
    };
    if (overrides) {
      for (var k in overrides) {
        if (Object.prototype.hasOwnProperty.call(overrides, k)) t[k] = overrides[k];
      }
    }
    return t;
  };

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
        reject(new Error('图片解码失败：' + (name || '图片') + '（文件可能已损坏或格式不受支持，建议转为 PNG / JPG 后重试）'));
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
        reject(new Error('读取图片失败：' + (file.name || '文件') + '（文件可能被占用、已移动或没有读取权限）'));
      };
      fr.readAsDataURL(file);
    });
  };

  /* ---------- 撤销历史 / 历史快照 ---------- */
  var hist = { undo: [], redo: [], pending: null };
  var MAX_HISTORY = 60;
  // 历史快照总字符上限：超出后自动丢弃较早的快照，避免大工程长时间编辑后占满内存
  var MAX_HISTORY_CHARS = 12000000;
  var histTrimmed = 0;

  function histTotalChars() {
    var total = 0;
    var i;
    for (i = 0; i < hist.undo.length; i++) total += (hist.undo[i].snap || '').length;
    for (i = 0; i < hist.redo.length; i++) total += (hist.redo[i].snap || '').length;
    return total;
  }

  function pruneHistory() {
    while ((hist.undo.length > MAX_HISTORY || histTotalChars() > MAX_HISTORY_CHARS) && hist.undo.length > 1) {
      hist.undo.shift();
      histTrimmed++;
    }
    while (hist.redo.length > MAX_HISTORY) hist.redo.shift();
  }

  M.snapshot = function () {
    return JSON.stringify(M.state.docs);
  };

  M.beginEdit = function (label) {
    if (hist.pending === null) {
      hist.pending = {
        snap: M.snapshot(),
        label: typeof label === 'string' && label ? label : '编辑',
        time: Date.now()
      };
    }
  };

  M.endEdit = function () {
    if (hist.pending === null) return false;
    var cur = M.snapshot();
    var changed = cur !== hist.pending.snap;
    if (changed) {
      hist.undo.push(hist.pending);
      hist.redo.length = 0;
      pruneHistory();
    }
    hist.pending = null;
    return changed;
  };

  M.cancelEdit = function () {
    hist.pending = null;
  };

  M.undo = function () {
    if (!hist.undo.length) return false;
    var entry = hist.undo.pop();
    hist.redo.push({ snap: M.snapshot(), label: entry.label || '编辑', time: Date.now() });
    M.state.docs = JSON.parse(entry.snap);
    M.repairSelection();
    return true;
  };

  M.redo = function () {
    if (!hist.redo.length) return false;
    var entry = hist.redo.pop();
    hist.undo.push({ snap: M.snapshot(), label: entry.label || '编辑', time: Date.now() });
    pruneHistory();
    M.state.docs = JSON.parse(entry.snap);
    M.repairSelection();
    return true;
  };

  M.historyInfo = function () {
    return {
      count: hist.undo.length,
      redo: hist.redo.length,
      chars: histTotalChars(),
      limit: MAX_HISTORY,
      charLimit: MAX_HISTORY_CHARS
    };
  };

  // 自检 / 界面提示用：取出并清零「因占用过大而自动清理较早快照」的计数
  M.takeHistoryTrimmed = function () {
    var n = histTrimmed;
    histTrimmed = 0;
    return n;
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
    histTrimmed = 0;
  };

  // 历史快照列表：按时间顺序从旧到新，最后一项为「当前」
  M.historyList = function () {
    var out = [];
    for (var i = 0; i < hist.undo.length; i++) {
      out.push({ index: i, label: hist.undo[i].label || '编辑', time: hist.undo[i].time || 0, current: false });
    }
    out.push({ index: hist.undo.length, label: '当前状态', time: 0, current: true });
    return out;
  };

  // 点击历史快照回退到对应版本
  M.restoreSnapshot = function (index) {
    var n = hist.undo.length;
    if (index < 0 || index >= n) return false;
    var target = hist.undo[index];
    var curSnap = M.snapshot();
    // 后续状态全部转为可重做记录（栈顶为紧接着下一步）
    var nextRedo = [{ snap: curSnap, label: target.label || '编辑', time: Date.now() }];
    for (var k = n - 1; k > index; k--) nextRedo.push(hist.undo[k]);
    hist.redo = nextRedo;
    hist.undo = hist.undo.slice(0, index);
    M.state.docs = JSON.parse(target.snap);
    M.repairSelection();
    return true;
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
      M.state.selectedLayerIds = [];
      found = doc.slots[0];
    }
    var ids = M.state.selectedLayerIds || [];
    var valid = [];
    for (var j = 0; j < found.layers.length; j++) {
      if (ids.indexOf(found.layers[j].id) >= 0) valid.push(found.layers[j].id);
    }
    // 兼容只设置了 activeLayerId 的情况
    var hasActive = false;
    for (var k = 0; k < found.layers.length; k++) {
      if (found.layers[k].id === M.state.activeLayerId) hasActive = true;
    }
    if (hasActive) {
      if (valid.indexOf(M.state.activeLayerId) < 0) valid.unshift(M.state.activeLayerId);
    } else if (valid.length) {
      M.state.activeLayerId = valid[valid.length - 1];
    }
    if (!valid.length) M.state.activeLayerId = null;
    M.state.selectedLayerIds = valid;
  };
})();
