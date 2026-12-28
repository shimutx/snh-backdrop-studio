/* ===== SNH Backdrop Studio · 导出 SNH 主题包（.sna / .snf / .sns） ===== */
(function () {
  'use strict';

  var SNH = window.SNH;
  var M = SNH.model;
  var R = SNH.render;

  var POS_OPTS = [
    ['0', '0 · 左上角'],
    ['1', '1 · 顶部居中'],
    ['2', '2 · 右上角'],
    ['3', '3 · 左下角'],
    ['4', '4 · 底部居中'],
    ['5', '5 · 右下角']
  ];

  // 弹窗动画下拉选项：值仍为主程序的 0-15（实际播放时主程序会 +1 对应 1-16 号动画）
  var ANIM_OPTS = [
    ['0', '0 · 渐隐渐显'],
    ['1', '1 · 中心放大'],
    ['2', '2 · 左右拉开'],
    ['3', '3 · 上下拉开'],
    ['4', '4 · 从右到左'],
    ['5', '5 · 从下到上'],
    ['6', '6 · 从左到右'],
    ['7', '7 · 从上到下'],
    ['8', '8 · 从右下到左上'],
    ['9', '9 · 从左下到右上'],
    ['10', '10 · 从左上到右下'],
    ['11', '11 · 从右上到左下'],
    ['12', '12 · 从左到右旋转'],
    ['13', '13 · 从右到左旋转'],
    ['14', '14 · 从上到下旋转'],
    ['15', '15 · 从下到上旋转']
  ];

  function h(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  }

  function toast(msg, type) {
    var el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.className = 'toast on' + (type === 'err' ? ' err' : '');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () {
      el.className = 'toast' + (type === 'err' ? ' err' : '');
    }, 2200);
  }

  function downloadBlob(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  }

  /* ---------- ZIP（默认压缩等级 deflate；不支持时 store） ---------- */
  var CRC_TABLE = null;
  function crc32(bytes) {
    if (!CRC_TABLE) {
      CRC_TABLE = new Uint32Array(256);
      for (var n = 0; n < 256; n++) {
        var c = n;
        for (var k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
        CRC_TABLE[n] = c >>> 0;
      }
    }
    var crc = 0xffffffff;
    for (var i = 0; i < bytes.length; i++) crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    return (crc ^ 0xffffffff) >>> 0;
  }

  function canvasToPngBytes(cv) {
    return new Promise(function (resolve, reject) {
      cv.toBlob(function (blob) {
        if (!blob) {
          reject(new Error('图片编码失败'));
          return;
        }
        if (blob.arrayBuffer) {
          blob.arrayBuffer().then(function (ab) { resolve(new Uint8Array(ab)); }, reject);
        } else {
          var fr = new FileReader();
          fr.onload = function () {
            var s = String(fr.result || '');
            var bin = atob(s.slice(s.indexOf(',') + 1));
            var out = new Uint8Array(bin.length);
            for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
            resolve(out);
          };
          fr.onerror = function () { reject(new Error('图片编码失败')); };
          fr.readAsDataURL(blob);
        }
      }, 'image/png');
    });
  }

  function deflateRaw(bytes) {
    if (typeof CompressionStream === 'undefined' || !Blob.prototype.stream) return Promise.resolve(null);
    try {
      var cs = new CompressionStream('deflate-raw');
      var stream = new Blob([bytes]).stream().pipeThrough(cs);
      return new Response(stream).arrayBuffer().then(function (ab) {
        return new Uint8Array(ab);
      }, function () { return null; });
    } catch (e) {
      return Promise.resolve(null);
    }
  }

  function buildZipBytes(entries) {
    return Promise.all(entries.map(function (e) {
      var nameBytes = new TextEncoder().encode(e.name);
      var crc = crc32(e.data);
      return deflateRaw(e.data).then(function (deflated) {
        if (deflated && deflated.length < e.data.length) {
          return { nameBytes: nameBytes, method: 8, crc: crc, comp: deflated, raw: e.data };
        }
        return { nameBytes: nameBytes, method: 0, crc: crc, comp: e.data, raw: e.data };
      });
    })).then(function (recs) {
      var now = new Date();
      var dosTime = ((now.getHours() & 31) << 11) | ((now.getMinutes() & 63) << 5) | ((Math.floor(now.getSeconds() / 2)) & 31);
      var dosDate = (((Math.max(1980, now.getFullYear()) - 1980) & 127) << 9) | (((now.getMonth() + 1) & 15) << 5) | (now.getDate() & 31);
      function u16(v) { return [v & 255, (v >>> 8) & 255]; }
      function u32(v) { return [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]; }
      var chunks = [];
      var central = [];
      var offset = 0;
      recs.forEach(function (r) {
        var lh = [0x50, 0x4b, 0x03, 0x04].concat(
          u16(20), u16(0x0800), u16(r.method), u16(dosTime), u16(dosDate),
          u32(r.crc), u32(r.comp.length), u32(r.raw.length), u16(r.nameBytes.length), u16(0)
        );
        var lhBytes = new Uint8Array(lh);
        chunks.push(lhBytes, r.nameBytes, r.comp);
        var ch = [0x50, 0x4b, 0x01, 0x02].concat(
          u16(20), u16(20), u16(0x0800), u16(r.method), u16(dosTime), u16(dosDate),
          u32(r.crc), u32(r.comp.length), u32(r.raw.length),
          u16(r.nameBytes.length), u16(0), u16(0), u16(0), u16(0),
          u32(0), u32(offset)
        );
        central.push(new Uint8Array(ch), r.nameBytes);
        offset += lhBytes.length + r.nameBytes.length + r.comp.length;
      });
      var cdStart = offset;
      var cdSize = 0;
      central.forEach(function (x) {
        chunks.push(x);
        cdSize += x.length;
      });
      var eocd = [0x50, 0x4b, 0x05, 0x06].concat(
        u16(0), u16(0), u16(recs.length), u16(recs.length), u32(cdSize), u32(cdStart), u16(0)
      );
      chunks.push(new Uint8Array(eocd));
      var total = 0;
      chunks.forEach(function (x) { total += x.length; });
      var out = new Uint8Array(total);
      var pos = 0;
      chunks.forEach(function (x) {
        out.set(x, pos);
        pos += x.length;
      });
      return out;
    });
  }

  /* ---------- 与 SNH 主程序模板一致的字段定义与默认值 ---------- */
  var PACKS = {
    achievement: {
      label: '成就通知',
      short: '成就',
      type: 'achievement',
      ext: '.sna',
      common: [
        { key: 'animation', label: '弹窗动画', type: 'select', options: ANIM_OPTS, tip: '选择弹窗出现时的动画效果' },
        { key: 'position', label: '弹窗位置', type: 'select', options: POS_OPTS, tip: '弹窗显示在「游戏窗口」或「屏幕」中的位置' },
        { key: 'distance', label: '弹窗边距', type: 'float', min: 0, max: 50, step: 0.5, tip: '弹窗距离游戏窗口或屏幕边缘的边距\n - 范围 0%-50%，支持小数' },
        { key: 'duration', label: '显示时长（秒）', type: 'float', min: 1, max: 20, step: 0.5, tip: '弹窗显示的时长\n - 范围 1-20 秒，支持小数' },
        { key: 'darkness', label: '背景暗度（0-100%）', type: 'percent255', min: 0, max: 100, step: 1, tip: '背景遮罩的暗度，0 表示不加深，100 最暗' },
        { key: 'rare_cond', label: '稀有成就条件（<%）', type: 'float', min: 0, max: 100, step: 0.1, rarityRow: true },
        { key: 'legend_cond', label: '传说成就条件（<%）', type: 'float', min: 0, max: 100, step: 0.1, rarityRow: true },
        { key: 'rank_mode', label: '按排名判定', type: 'bool', rarityRow: true },
        { key: 'gif', label: '右侧图标支持 GIF', type: 'bool', tip: '让「右侧图标」支持 GIF 动图' },
        { key: 'right_circular_icon', label: '右侧圆形图标', type: 'bool', tip: '开启后「右侧图标」以圆形显示' },
        { key: 'background_gif', label: '通知背景支持 GIF', type: 'bool', tip: '让「通知背景」支持 GIF 动图' }
      ],
      slots: [
        {
          key: 'normal', label: '普通成就', bg: 'bg_normal.png', bgField: 'normal_background',
          fields: [
            { key: 'normal_notice_title', label: '通知标题', type: 'text' },
            { key: 'normal_heading', label: '标题', type: 'text' },
            { key: 'normal_description', label: '描述', type: 'text' },
            { key: 'normal_icon', label: '标题图标', type: 'text' },
            { key: 'normal_right_icon', label: '右侧图标', type: 'text', tip: '{TransparentIcon} 为不使用右侧图标' },
            { key: 'normal_sound', label: '音效', type: 'text' }
          ]
        },
        {
          key: 'rare', label: '稀有成就', bg: 'bg_rare.png', bgField: 'rare_background',
          fields: [
            { key: 'rare_notice_title', label: '通知标题', type: 'text' },
            { key: 'rare_heading', label: '标题', type: 'text' },
            { key: 'rare_description', label: '描述', type: 'text' },
            { key: 'rare_icon', label: '标题图标', type: 'text' },
            { key: 'rare_right_icon', label: '右侧图标', type: 'text', tip: '{TransparentIcon} 为不使用右侧图标' },
            { key: 'rare_sound', label: '音效', type: 'text' }
          ]
        },
        {
          key: 'legend', label: '传说成就', bg: 'bg_legend.png', bgField: 'legendary_background',
          fields: [
            { key: 'legendary_notice_title', label: '通知标题', type: 'text' },
            { key: 'legendary_heading', label: '标题', type: 'text' },
            { key: 'legendary_description', label: '描述', type: 'text' },
            { key: 'legendary_icon', label: '标题图标', type: 'text' },
            { key: 'legendary_right_icon', label: '右侧图标', type: 'text', tip: '{TransparentIcon} 为不使用右侧图标' },
            { key: 'legendary_sound', label: '音效', type: 'text' }
          ]
        },
        {
          key: 'complete', label: '圆满通关', bg: 'bg_complete.png', bgField: 'completion_background',
          fields: [
            { key: 'completion_notice_title', label: '通知标题', type: 'text' },
            { key: 'completion_heading', label: '标题', type: 'text' },
            { key: 'completion_description', label: '描述', type: 'text' },
            { key: 'completion_icon', label: '标题图标', type: 'text' },
            { key: 'completion_right_icon', label: '右侧图标', type: 'text', tip: '{TransparentIcon} 为不使用右侧图标' },
            { key: 'completion_sound', label: '音效', type: 'text' }
          ]
        }
      ],
      defaults: function () {
        return {
          animation: 4, position: 2, distance: 3.0, duration: 5.0, darkness: 0,
          gif: false, right_circular_icon: true, background_gif: false,
          rare_cond: 25.0, legend_cond: 10.0, rank_mode: true,
          normal_notice_title: '解锁成就！', normal_heading: '{AchName}', normal_description: '{AchDesc}',
          normal_icon: '{TrophyIcon}', normal_right_icon: '{TransparentIcon}', normal_sound: '{AchvSound}',
          rare_notice_title: '解锁稀有成就！', rare_heading: '{AchName}', rare_description: '{AchDesc}',
          rare_icon: '{TrophyIcon}', rare_right_icon: '{TransparentIcon}', rare_sound: '{AchvSound}',
          legendary_notice_title: '解锁传说成就！', legendary_heading: '{AchName}', legendary_description: '{AchDesc}',
          legendary_icon: '{TrophyIcon}', legendary_right_icon: '{TransparentIcon}', legendary_sound: '{AchvSound}',
          completion_notice_title: '全成就达成！', completion_heading: '{AchName}', completion_description: '{AchDesc}',
          completion_icon: '{TrophyIcon}', completion_right_icon: '{TransparentIcon}', completion_sound: '{AchvDeckSound}'
        };
      }
    },
    friend: {
      label: '好友通知',
      short: '好友',
      type: 'friend',
      ext: '.snf',
      common: [
        { key: 'animation', label: '弹窗动画', type: 'select', options: ANIM_OPTS, tip: '选择弹窗出现时的动画效果' },
        { key: 'position', label: '弹窗位置', type: 'select', options: POS_OPTS, tip: '弹窗显示在「游戏窗口」或「屏幕」中的位置' },
        { key: 'distance', label: '弹窗边距', type: 'float', min: 0, max: 50, step: 0.5, tip: '弹窗距离游戏窗口或屏幕边缘的边距\n - 范围 0%-50%，支持小数' },
        { key: 'duration', label: '显示时长（秒）', type: 'float', min: 1, max: 20, step: 0.5, tip: '弹窗显示的时长\n - 范围 1-20 秒，支持小数' },
        { key: 'darkness', label: '背景暗度（0-100%）', type: 'percent255', min: 0, max: 100, step: 1, tip: '背景遮罩的暗度，0 表示不加深，100 最暗' },
        { key: 'cooldown', label: '冷却时间（秒）', type: 'int', min: 0, max: 7200, step: 1, tip: '同一好友在冷却时间内不重复通知\n - 每个好友独立计算\n - 范围 0-7200 秒，0 表示不限制' },
        { key: 'gif', label: '右侧图标支持 GIF', type: 'bool', tip: '让「右侧图标」支持 GIF 动图' },
        { key: 'right_circular_icon', label: '右侧圆形图标', type: 'bool', tip: '开启后「右侧图标」以圆形显示' },
        { key: 'background_gif', label: '通知背景支持 GIF', type: 'bool', tip: '让「通知背景」支持 GIF 动图' }
      ],
      slots: [
        {
          key: 'online', label: '好友加入游戏', bg: 'bg_enter.png', bgField: 'enter_background',
          fields: [
            { key: 'enter_notice_title', label: '通知标题', type: 'text' },
            { key: 'enter_heading', label: '标题', type: 'text' },
            { key: 'enter_description', label: '描述', type: 'text' },
            { key: 'enter_icon', label: '标题图标', type: 'text' },
            { key: 'enter_right_icon', label: '右侧图标', type: 'text', tip: '{TransparentIcon} 为不使用右侧图标' },
            { key: 'enter_sound', label: '音效', type: 'text' }
          ]
        },
        {
          key: 'offline', label: '好友退出游戏', bg: 'bg_exit.png', bgField: 'exit_background',
          fields: [
            { key: 'exit_notice_title', label: '通知标题', type: 'text' },
            { key: 'exit_heading', label: '标题', type: 'text' },
            { key: 'exit_description', label: '描述', type: 'text' },
            { key: 'exit_icon', label: '标题图标', type: 'text' },
            { key: 'exit_right_icon', label: '右侧图标', type: 'text', tip: '{TransparentIcon} 为不使用右侧图标' },
            { key: 'exit_sound', label: '音效', type: 'text' }
          ]
        }
      ],
      defaults: function () {
        return {
          animation: 4, position: 2, distance: 3.0, duration: 5.0, darkness: 0, cooldown: 0,
          gif: false, right_circular_icon: true, background_gif: false,
          enter_notice_title: '好友加入游戏啦！', enter_heading: '{FriendName}',
          enter_description: '在线玩家{OnlinePlayers}人 • 好友{FriendCount}人',
          enter_icon: '{NotifyIcon}', enter_right_icon: '{TransparentIcon}', enter_sound: '{NotifySuccessSound}',
          exit_notice_title: '好友退出游戏！', exit_heading: '{FriendName}',
          exit_description: '在线玩家{OnlinePlayers}人 • 好友{FriendCount}人',
          exit_icon: '{NotifyIcon}', exit_right_icon: '{TransparentIcon}', exit_sound: '{NotifyErrorSound}'
        };
      }
    },
    boot: {
      label: '启动通知',
      short: '启动',
      type: 'startup',
      ext: '.sns',
      common: [
        { key: 'animation', label: '弹窗动画', type: 'select', options: ANIM_OPTS, tip: '选择弹窗出现时的动画效果' },
        { key: 'position', label: '弹窗位置', type: 'select', options: POS_OPTS, tip: '弹窗显示在「屏幕」中的位置' },
        { key: 'distance', label: '弹窗边距', type: 'float', min: 0, max: 50, step: 0.5, tip: '弹窗距离屏幕边缘的边距\n - 范围 0%-50%，支持小数' },
        { key: 'duration', label: '显示时长（秒）', type: 'float', min: 1, max: 20, step: 0.5, tip: '弹窗显示的时长\n - 范围 1-20 秒，支持小数' },
        { key: 'darkness', label: '背景暗度（0-100%）', type: 'percent255', min: 0, max: 100, step: 1, tip: '背景遮罩的暗度，0 表示不加深，100 最暗' },
        { key: 'gif', label: '通知图标支持 GIF', type: 'bool', tip: '让「通知图标」支持 GIF 动图' },
        { key: 'circular_icon', label: '圆形图标', type: 'bool', tip: '开启后「通知图标」以圆形显示' },
        { key: 'background_gif', label: '通知背景支持 GIF', type: 'bool', tip: '让「通知背景」支持 GIF 动图' },
        { key: 'show_friends', label: '显示同玩好友数', type: 'bool', tip: '在「在线人数」后追加显示正在游玩同一游戏的好友数量' }
      ],
      slots: [
        {
          key: 'boot', label: '启动通知', bg: 'bg_boot.png', bgField: 'background',
          fields: [
            { key: 'title', label: '标题', type: 'text' },
            { key: 'description', label: '描述', type: 'text' },
            { key: 'icon', label: '图标', type: 'text' },
            { key: 'sound', label: '音效', type: 'text' }
          ]
        }
      ],
      defaults: function () {
        return {
          animation: 4, position: 2, distance: 3.0, duration: 7.0, darkness: 50,
          gif: false, circular_icon: true, background_gif: false, show_friends: true,
          title: '进度 {AchProgress}', description: '时长 {Playtime}',
          icon: '{PlayerAvatar}', sound: '{GameStartSound}'
        };
      }
    }
  };

  var saved = {};
  var modalEl = null;
  var bodyEl = null;
  var chipEl = null;
  var titleTextEl = null;
  var currentPack = null;
  var currentCfg = null;
  var currentRarityWarns = [];

  function defaultCfg(pack) {
    return { name: '「' + pack.short + '」SNH主题', description: '', fields: pack.defaults(), dirty: false };
  }

  function normalizeCfg(pack, raw) {
    var base = defaultCfg(pack);
    if (!raw || typeof raw !== 'object') return base;
    var srcFields = raw.fields && typeof raw.fields === 'object' ? raw.fields : {};
    var fields = {};
    Object.keys(base.fields).forEach(function (k) {
      var v = srcFields[k];
      fields[k] = (v !== undefined && v !== null) ? v : base.fields[k];
    });
    return {
      name: typeof raw.name === 'string' ? raw.name : base.name,
      description: typeof raw.description === 'string' ? raw.description : '',
      fields: fields,
      dirty: true
    };
  }

  // 修改过主题包配置时标记为已修改并触发工程自动暂存
  function notifyDirty(cfg) {
    if (cfg) cfg.dirty = true;
    if (SNH.ui && SNH.ui.projectChanged) SNH.ui.projectChanged();
  }

  function getSavedConfigs() {
    var out = {};
    Object.keys(saved).forEach(function (tplId) {
      var cfg = saved[tplId];
      if (!cfg || !cfg.dirty) return;
      var fields = {};
      Object.keys(cfg.fields || {}).forEach(function (k) { fields[k] = cfg.fields[k]; });
      out[tplId] = {
        name: String(cfg.name === undefined || cfg.name === null ? '' : cfg.name),
        description: String(cfg.description === undefined || cfg.description === null ? '' : cfg.description),
        fields: fields
      };
    });
    return out;
  }

  function setSavedConfigs(data) {
    saved = {};
    if (!data || typeof data !== 'object') return;
    Object.keys(PACKS).forEach(function (tplId) {
      if (data[tplId] && typeof data[tplId] === 'object') {
        saved[tplId] = normalizeCfg(PACKS[tplId], data[tplId]);
      }
    });
  }

  function findSlot(doc, key) {
    if (!doc) return null;
    for (var i = 0; i < doc.slots.length; i++) {
      if (doc.slots[i].key === key) return doc.slots[i];
    }
    return null;
  }

  function cleanBase(name) {
    return String(name || '').replace(/\.png$/i, '').replace(/[\\/:*?"<>|]/g, '_').trim();
  }

  function slotBgName(slot, fallback) {
    var base = slot ? cleanBase(slot.file || slot.label) : '';
    return (base || fallback || 'backdrop') + '.png';
  }

  function ensureModal() {
    if (modalEl) return;
    modalEl = h('div', 'modal-mask');
    modalEl.id = 'tpModal';
    modalEl.hidden = true;
    var modal = h('div', 'modal modal-tp');
    var head = h('header', 'modal-head');
    var title = h('div', 'modal-title');
    titleTextEl = h('span', null, '导出主题包');
    title.appendChild(titleTextEl);
    chipEl = h('span', 'ver-chip', '');
    title.appendChild(chipEl);
    head.appendChild(title);
    var x = h('button', 'modal-x', '×');
    x.type = 'button';
    x.id = 'tpClose';
    x.title = '关闭 (Esc)';
    x.addEventListener('click', closeDialog);
    head.appendChild(x);
    modal.appendChild(head);
    bodyEl = h('div', 'modal-body');
    modal.appendChild(bodyEl);
    modalEl.appendChild(modal);
    modalEl.addEventListener('pointerdown', function (e) {
      if (e.target === modalEl) closeDialog();
    });
    document.body.appendChild(modalEl);
  }

  function closeDialog() {
    if (SNH.ui && SNH.ui.endSlotFileEdit) SNH.ui.endSlotFileEdit();
    if (modalEl) modalEl.hidden = true;
  }

  // 为导出主题包的每个配置项补全 ? 悬浮说明（参考 SNH 主程序设置页的帮助说明）
  function fieldTipText(def) {
    var key = def && def.key ? def.key : '';
    // 非文本字段直接使用各自的说明，避免 right_circular_icon / circular_icon 被下面的 _icon 规则误判
    if (def && def.type && def.type !== 'text') return def.tip || '';
    if (/_right_icon$/.test(key) || key === 'right_icon') {
      return '右侧图标推荐分辨率 184×184 或等比例图片\n - {TransparentIcon} 为不使用右侧图标\n - 实际图标在 SNH 主程序中设置';
    }
    if (/_notice_title$/.test(key) || key === 'notice_title') {
      return '弹窗顶部的小标题，例如「解锁成就！」';
    }
    if (/_heading$/.test(key) || key === 'heading' || key === 'title') {
      return '弹窗主标题文案，可使用 {AchName} / {FriendName} 等占位符';
    }
    if (/_description$/.test(key) || key === 'description') {
      return '弹窗描述文案，可使用 {AchDesc} / {OnlinePlayers} 等占位符';
    }
    if (/_icon$/.test(key) || key === 'icon') {
      if (key === 'icon') {
        return '启动通知图标推荐分辨率 184×184 或等比例图片\n - {PlayerAvatar} 为启动的游戏的图标\n - 实际图标在 SNH 主程序中设置';
      }
      return '标题图标推荐分辨率 128×128 或等比例图片\n - 可使用 {TrophyIcon} / {NotifyIcon} 等占位符\n - 实际图标在 SNH 主程序中设置';
    }
    if (/_sound$/.test(key) || key === 'sound') {
      if (key === 'sound') return '通知触发时播放的音效\n - 可使用 {GameStartSound} 等占位符\n - 实际音效在 SNH 主程序中设置';
      return '通知触发时播放的音效\n - 可使用 {AchvSound} / {AchvDeckSound} 等占位符\n - 实际音效在 SNH 主程序中设置';
    }
    return def && def.tip ? def.tip : '';
  }

  function attachTip(labelEl, text) {
    if (!text) return;
    // 需在 SNH 主程序中设置的项用低饱和警告色提醒，避免用户误以为在这里填写即可生效
    var warn = /SNH 主程序中设置/.test(text);
    var tip = h('span', 'tp-tip' + (warn ? ' warn' : ''), '?');
    tip.title = text;
    labelEl.appendChild(tip);
  }

  function addFieldControl(grid, def, cfg) {
    if (def.type === 'bool') {
      var cw = h('label', 'check tp-check');
      var cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = !!cfg.fields[def.key];
      cb.addEventListener('change', function () {
        cfg.fields[def.key] = cb.checked;
        notifyDirty(cfg);
      });
      cw.appendChild(cb);
      cw.appendChild(h('span', null, def.label));
      attachTip(cw, fieldTipText(def));
      grid.appendChild(cw);
      return;
    }
    var row = h('div', 'tp-field');
    var lb = h('label', 'tp-label', def.label);
    attachTip(lb, fieldTipText(def));
    row.appendChild(lb);
    var input;
    if (def.type === 'select') {
      input = document.createElement('select');
      input.className = 'text tp-input';
      (def.options || []).forEach(function (o) {
        var op = document.createElement('option');
        op.value = String(o[0]);
        op.textContent = o[1];
        input.appendChild(op);
      });
      input.value = String(cfg.fields[def.key]);
      input.addEventListener('change', function () {
        cfg.fields[def.key] = input.value;
        notifyDirty(cfg);
      });
    } else if (def.type === 'percent255') {
      // 界面按 0-100% 显示，配置中仍保存主程序使用的 0-255 暗度值
      input = document.createElement('input');
      input.type = 'number';
      input.className = 'num tp-input';
      input.min = '0';
      input.max = '100';
      input.step = '1';
      function rawToPct(raw) {
        var n = parseFloat(raw);
        if (!isFinite(n)) n = 0;
        n = Math.max(0, Math.min(255, n));
        return Math.round(n * 100 / 255);
      }
      input.value = String(rawToPct(cfg.fields[def.key]));
      input.addEventListener('input', function () {
        var pct = parseFloat(input.value);
        if (!isFinite(pct)) return;
        pct = Math.max(0, Math.min(100, pct));
        cfg.fields[def.key] = Math.round(pct * 255 / 100);
        notifyDirty(cfg);
      });
      input.addEventListener('change', function () {
        var pct = parseFloat(input.value);
        if (!isFinite(pct)) pct = 0;
        pct = Math.round(Math.max(0, Math.min(100, pct)));
        input.value = String(pct);
        cfg.fields[def.key] = Math.round(pct * 255 / 100);
        notifyDirty(cfg);
      });
    } else if (def.type === 'int' || def.type === 'float') {
      input = document.createElement('input');
      input.type = 'number';
      input.className = 'num tp-input';
      if (def.min !== undefined) input.min = String(def.min);
      if (def.max !== undefined) input.max = String(def.max);
      if (def.step !== undefined) input.step = String(def.step);
      input.value = String(cfg.fields[def.key]);
      input.addEventListener('input', function () {
        cfg.fields[def.key] = input.value;
        notifyDirty(cfg);
      });
    } else {
      input = document.createElement('input');
      input.type = 'text';
      input.className = 'text tp-input';
      input.spellcheck = false;
      input.value = String(cfg.fields[def.key] === undefined ? '' : cfg.fields[def.key]);
      input.addEventListener('input', function () {
        cfg.fields[def.key] = input.value;
        notifyDirty(cfg);
      });
    }
    row.appendChild(input);
    grid.appendChild(row);
  }

  function clampRate(v, fb) {
    var n = parseFloat(v);
    if (!isFinite(n)) n = fb;
    n = Math.max(0, Math.min(100, n));
    return Math.round(n * 10) / 10;
  }

  function fmtRate(n) {
    return String(Math.round(n * 100) / 100);
  }

  function isRankModeOn(cfg) {
    var v = cfg && cfg.fields ? cfg.fields.rank_mode : undefined;
    if (v === undefined || v === null) return true;
    return v === true || v === 1 || v === '1' || v === 'true';
  }

  function flashRarityWarnEl(el) {
    if (!el) return;
    el.classList.remove('flash');
    void el.offsetWidth;
    el.classList.add('flash');
    clearTimeout(flashRarityWarnEl._t);
    flashRarityWarnEl._t = setTimeout(function () { el.classList.remove('flash'); }, 2300);
  }

  // 成就通知：稀有度阈值可视化设置 + 已配置成就解锁率提示
  function buildRarityPanel(cfg) {
    var wrap = h('div', 'tp-rarity');
    var head = h('div', 'tp-rarity-head');
    var titleWrap = h('span', 'tp-rarity-titlewrap');
    var titleEl = h('span', 'tp-rarity-title', '成就稀有度（按排名判定）');
    var helpEl = h('span', 'tp-rarity-help', '?');
    helpEl.tabIndex = 0;
    helpEl.setAttribute('role', 'button');
    helpEl.setAttribute('aria-label', '成就稀有度判定说明');
    var helpPop = h('span', 'tp-rarity-help-pop');
    var helpCard = h('span', 'tp-rarity-help-card');
    helpCard.appendChild(h('b', null, '按当前游戏的全球玩家「成就解锁率」分配「成就稀有度」'));
    [
      '开启「按排名判定」时：数值作为比例，传说 = 最稀有前 X%，稀有 = 排除传说后剩余成就的最稀有前 Y%（按当前成就总数计算）',
      '关闭「按排名判定」时：低于「传说条件」为传说，低于「稀有条件」为稀有（0%-100%，支持小数，如 3.5%）',
      '同解锁率视为同一档；圆满通关占用 1 个传说名额'
    ].forEach(function (line) {
      helpCard.appendChild(h('span', 'tp-help-line', line));
    });
    helpPop.appendChild(helpCard);
    helpEl.appendChild(helpPop);
    titleWrap.appendChild(titleEl);
    titleWrap.appendChild(helpEl);
    head.appendChild(titleWrap);
    head.appendChild(h('span', 'tp-rarity-sub', '解锁率从高到低 →　最后一枚解锁的成就是圆满通关（与解锁率无关）'));
    wrap.appendChild(head);

    var bar = h('div', 'tp-rarity-bar');
    var track = h('div', 'tp-rarity-track');
    var segNormal = h('div', 'tp-rarity-seg normal');
    var segRare = h('div', 'tp-rarity-seg rare');
    var segLegend = h('div', 'tp-rarity-seg legend');
    var segComplete = h('div', 'tp-rarity-seg complete');
    function segText(seg, title) {
      seg.appendChild(h('b', null, title));
      var sp = h('span', null, '');
      seg.appendChild(sp);
      return sp;
    }
    var subNormal = segText(segNormal, '普通成就');
    var subRare = segText(segRare, '稀有成就');
    var subLegend = segText(segLegend, '传说成就');
    var subComplete = segText(segComplete, '圆满通关');
    subComplete.textContent = '最后解锁';
    segComplete.title = '圆满通关：最后解锁的成就（与解锁率无关，占用对应稀有度区间的 1 个名额）';
    track.appendChild(segNormal);
    track.appendChild(segRare);
    track.appendChild(segLegend);
    bar.appendChild(track);
    bar.appendChild(segComplete);
    wrap.appendChild(bar);

    var row = h('div', 'tp-rarity-row');
    var conds = h('div', 'tp-rarity-conds');
    function condBox(labelText, cls, value, tip) {
      var box = h('label', 'tp-cond ' + cls);
      box.title = tip;
      var lab = h('span', 'tp-cond-lab', labelText);
      box.appendChild(lab);
      var input = document.createElement('input');
      input.type = 'number';
      input.className = 'num tp-input tp-rarity-in';
      input.min = '0';
      input.max = '100';
      input.step = '0.1';
      input.value = String(value === undefined || value === null ? '' : value);
      box.appendChild(input);
      box.appendChild(h('span', 'tp-cond-unit', '%'));
      return { box: box, input: input, lab: lab };
    }
    var rareCtl = condBox('稀有成就条件 <', 'nr', cfg.fields.rare_cond, '');
    var legendCtl = condBox('传说成就条件 <', 'rl', cfg.fields.legend_cond, '');
    // 按排名判定：默认开启（与 SNH 主程序一致），放在「稀有成就比例」左侧
    var rankOpt = h('label', 'tp-rank-opt');
    rankOpt.title = '开启后按「成就总数比例排名」判定稀有度；关闭后按全球解锁率阈值判定';
    var rankCb = document.createElement('input');
    rankCb.type = 'checkbox';
    rankCb.className = 'tp-rank-cb';
    rankCb.checked = isRankModeOn(cfg);
    rankCb.addEventListener('change', function () {
      cfg.fields.rank_mode = rankCb.checked;
      notifyDirty(cfg);
      update();
    });
    rankOpt.appendChild(rankCb);
    rankOpt.appendChild(h('span', null, '按排名判定'));
    conds.appendChild(rankOpt);
    conds.appendChild(rareCtl.box);
    conds.appendChild(legendCtl.box);
    var resetCondBtn = h('button', 'tp-cond-reset');
    resetCondBtn.type = 'button';
    resetCondBtn.title = '恢复默认稀有度阈值（稀有 25% / 传说 10%）';
    resetCondBtn.setAttribute('aria-label', '恢复默认稀有度阈值');
    resetCondBtn.innerHTML = '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3.2 8a4.8 4.8 0 1 0 1.5-3.5"/><path d="M3 2.8v2.7h2.7"/></svg>';
    resetCondBtn.addEventListener('click', function () {
      cfg.fields.rare_cond = 25;
      cfg.fields.legend_cond = 10;
      rareCtl.input.value = '25';
      legendCtl.input.value = '10';
      notifyDirty(cfg);
      update();
    });
    conds.appendChild(resetCondBtn);
    row.appendChild(conds);
    var statEl = h('div', 'tp-rarity-stat');
    row.appendChild(statEl);
    wrap.appendChild(row);
    var warnEl = h('div', 'tp-rarity-warn');
    warnEl.hidden = true;
    wrap.appendChild(warnEl);

    function update() {
      var rankOn = isRankModeOn(cfg);
      var rare = clampRate(cfg.fields.rare_cond, 25);
      var legend = clampRate(cfg.fields.legend_cond, 10);
      if (rankCb.checked !== rankOn) rankCb.checked = rankOn;
      var wL, wR, wN;
      if (rankOn) {
        // 按排名判定：数值作为比例，传说 = 最稀有前 X%，稀有 = 排除传说后剩余成就的最稀有前 Y%
        wL = legend;
        wR = (100 - legend) * rare / 100;
        wN = Math.max(0, 100 - wL - wR);
        titleEl.textContent = '成就稀有度（按排名判定）';
        rareCtl.lab.textContent = '稀有成就比例';
        legendCtl.lab.textContent = '传说成就比例';
        rareCtl.box.title = '按排名判定：排除传说成就后，剩余成就中解锁率最低的前此比例进入稀有（按当前成就总数计算）';
        legendCtl.box.title = '按排名判定：全部成就中解锁率最低的前此比例进入传说（按当前成就总数计算）';
        segNormal.title = '普通成就：未进入稀有 / 传说的其余成就';
        segRare.title = '稀有成就：排除传说后，剩余成就中解锁率最低的前 ' + fmtRate(rare) + '%';
        segLegend.title = '传说成就：全部成就中解锁率最低的前 ' + fmtRate(legend) + '%';
        segComplete.title = '圆满通关：最后解锁的成就（与解锁率无关，占用 1 个传说名额）';
        subNormal.textContent = '其余成就';
        subRare.textContent = '其余最稀有前 ' + fmtRate(rare) + '%';
        subLegend.textContent = '最稀有前 ' + fmtRate(legend) + '%';
      } else {
        wR = Math.max(0, rare - legend);
        wL = legend;
        wN = Math.max(0, 100 - wR - wL);
        titleEl.textContent = '成就稀有度（按解锁率判定）';
        rareCtl.lab.textContent = '稀有成就条件 <';
        legendCtl.lab.textContent = '传说成就条件 <';
        rareCtl.box.title = '解锁率低于此值才进入稀有 / 传说；高于此值为普通成就';
        legendCtl.box.title = '解锁率低于此值为传说成就；介于两个阈值之间为稀有成就';
        segNormal.title = '普通成就：解锁率 > ' + fmtRate(rare) + '%';
        segRare.title = '稀有成就：' + fmtRate(legend) + '% < 解锁率 < ' + fmtRate(rare) + '%';
        segLegend.title = '传说成就：解锁率 < ' + fmtRate(legend) + '%';
        segComplete.title = '圆满通关：最后解锁的成就（与解锁率无关，占用对应稀有度区间的 1 个名额）';
        subNormal.textContent = '解锁率 > ' + fmtRate(rare) + '%';
        subRare.textContent = wR > 0 ? (fmtRate(legend) + '% < 解锁率 < ' + fmtRate(rare) + '%') : '无区间';
        subLegend.textContent = '解锁率 < ' + fmtRate(legend) + '%';
      }
      segNormal.style.width = wN + '%';
      segRare.style.width = wR + '%';
      segLegend.style.width = wL + '%';
      segNormal.classList.remove('empty');
      segRare.classList.remove('empty');
      segLegend.classList.remove('empty');
      segComplete.classList.remove('empty');

      var list = (M.state.achievements && M.state.achievements.list) || [];
      var pcts = [];
      for (var i = 0; i < list.length; i++) {
        var p = list[i] ? list[i].percent : null;
        if (typeof p === 'number' && isFinite(p)) pcts.push(p);
      }
      statEl.innerHTML = '';
      warnEl.innerHTML = '';
      var warnWasHidden = warnEl.hidden;
      warnEl.hidden = true;
      var warns = [];
      if (rankOn) {
        if (legend <= 0) warns.push('传说成就比例为 0%，不会触发「传说成就」通知；请提高该比例。');
        if (rare <= 0) warns.push('稀有成就比例为 0%，不会触发「稀有成就」通知；请提高该比例。');
      } else {
        if (rare <= legend) {
          warns.push('稀有成就条件需大于传说成就条件，当前不会触发「稀有成就」通知。');
        }
        if (legend <= 0) {
          warns.push('传说成就条件为 0%，不会触发「传说成就」通知；请提高该阈值。');
        }
      }
      if (!list.length) {
        statEl.textContent = '尚未在「配置成就」中配置成就列表；配置后可在这里提示各稀有度通知是否会被触发。';
      } else if (!pcts.length) {
        statEl.textContent = '已配置 ' + list.length + ' 个成就（含「圆满通关」1 个），但缺少解锁率数据，无法检查各稀有度通知是否会被触发。';
      } else {
        var pN = 0, pR = 0, pL = 0;
        var cN = 0, cR = 0, cL = 0, cC = 1;
        if (rankOn) {
          // 与 SNH 主程序一致：传说名额 L = round(N×传说比例%)，正比例保底 1；
          // 稀有 = 排除传说后剩余成就中 round((N-L)×稀有比例%)，正比例保底 1；同率同档
          var sorted = pcts.slice().sort(function (a, b) { return a - b; });
          var totalP = sorted.length;
          var quotaL = 0, quotaR = 0;
          if (legend > 0) {
            quotaL = Math.round(totalP * legend / 100);
            if (quotaL < 1) quotaL = 1;
            if (quotaL > totalP) quotaL = totalP;
          }
          var remainP = totalP - quotaL;
          if (remainP > 0 && rare > 0) {
            quotaR = Math.round(remainP * rare / 100);
            if (quotaR < 1) quotaR = 1;
            if (quotaR > remainP) quotaR = remainP;
          }
          var lgBound = quotaL > 0 ? sorted[Math.min(quotaL - 1, totalP - 1)] : null;
          var rrBound = quotaR > 0 ? sorted[Math.min(quotaL + quotaR - 1, totalP - 1)] : null;
          var qN = 0, qR = 0, qL = 0;
          for (var q = 0; q < pcts.length; q++) {
            if (lgBound !== null && pcts[q] <= lgBound) qL++;
            else if (rrBound !== null && pcts[q] <= rrBound) qR++;
            else qN++;
          }
          pN = qN; pR = qR; pL = qL;
          cN = qN; cR = qR; cL = qL;
          // 最后一个解锁的成就触发「圆满通关」，占用其所在区间的 1 个名额
          var minRank = sorted[0];
          if (lgBound !== null && minRank <= lgBound) cL = Math.max(0, cL - 1);
          else if (rrBound !== null && minRank <= rrBound) cR = Math.max(0, cR - 1);
          else cN = Math.max(0, cN - 1);
        } else {
          var minP = pcts[0];
          for (var k = 0; k < pcts.length; k++) {
            if (pcts[k] > rare) pN++;
            else if (pcts[k] < legend) pL++;
            else pR++;
            if (pcts[k] < minP) minP = pcts[k];
          }
          // 最后一个解锁的成就触发「圆满通关」，按最低解锁率占用并替换对应区间的 1 个名额
          cN = pN; cR = pR; cL = pL;
          if (minP > rare) cN = Math.max(0, cN - 1);
          else if (minP < legend) cL = Math.max(0, cL - 1);
          else cR = Math.max(0, cR - 1);
        }
        statEl.appendChild(document.createTextNode('当前已配置 ' + list.length + ' 个成就' +
          (pcts.length < list.length ? '（' + pcts.length + ' 个有解锁率）' : '') + '：'));
        statEl.appendChild(h('span', 'tp-stat-item c-normal', '普通 ' + cN));
        statEl.appendChild(document.createTextNode(' · '));
        statEl.appendChild(h('span', 'tp-stat-item c-rare', '稀有 ' + cR));
        statEl.appendChild(document.createTextNode(' · '));
        statEl.appendChild(h('span', 'tp-stat-item c-legend', '传说 ' + cL));
        statEl.appendChild(document.createTextNode(' · '));
        statEl.appendChild(h('span', 'tp-stat-item c-complete', '圆满通关 ' + cC));
        statEl.appendChild(document.createTextNode(' 个'));
        // 某稀有度实际可触发数量为 0 时，区间条对应段变灰且名称划掉，直观提示不会触发
        segNormal.classList.toggle('empty', cN === 0);
        segRare.classList.toggle('empty', cR === 0);
        segLegend.classList.toggle('empty', cL === 0);

        if (rankOn) {
          if (legend > 0 && cL === 0) {
            warns.push('按排名判定下，当前传说区间只有最后解锁的那一个成就，它会计入「圆满通关」，因此不会触发「传说成就」通知；可适当提高传说比例。');
          }
          if (rare > 0 && cR === 0) {
            warns.push('按排名判定下，当前稀有区间只有最后解锁的那一个成就，它会计入「圆满通关」，因此不会触发「稀有成就」通知；可适当提高稀有比例。');
          }
          if (pN === 0) {
            warns.push('按当前比例所有成就都会进入稀有 / 传说，不会触发「普通成就」通知；可适当降低稀有 / 传说比例。');
          } else if (cN === 0) {
            warns.push('当前普通区间的成就只有最后解锁的那一个，它会计入「圆满通关」，因此不会触发「普通成就」通知。');
          }
        } else {
          if (rare > legend) {
            if (pR === 0) {
              warns.push('当前成就中没有解锁率在 ' + fmtRate(legend) + '% ~ ' + fmtRate(rare) + '% 的成就，不会触发「稀有成就」通知；可适当调整阈值。');
            } else if (cR === 0) {
              warns.push('当前稀有区间内只有最后解锁的那一个成就，它会计入「圆满通关」，因此不会触发「稀有成就」通知；可适当调整阈值。');
            }
          }
          if (legend > 0) {
            if (pL === 0) {
              warns.push('当前成就中没有解锁率低于 ' + fmtRate(legend) + '% 的成就，不会触发「传说成就」通知；可适当提高传说阈值。');
            } else if (cL === 0) {
              warns.push('当前解锁率低于 ' + fmtRate(legend) + '% 的成就只有最后解锁的那一个，它会计入「圆满通关」，因此不会触发「传说成就」通知；可适当提高传说阈值。');
            }
          }
          if (pN === 0) {
            warns.push('当前成就解锁率都没有高于普通阈值，不会触发「普通成就」通知；可适当提高稀有阈值。');
          } else if (cN === 0) {
            warns.push('当前高于普通阈值的成就只有最后解锁的那一个，它会计入「圆满通关」，因此不会触发「普通成就」通知。');
          }
        }
        if (pcts.length < list.length) {
          warns.push('有 ' + (list.length - pcts.length) + ' 个成就缺少解锁率数据，统计结果可能不完整。');
        }
      }
      currentRarityWarns = warns.slice();
      if (warns.length) {
        for (var wi = 0; wi < warns.length; wi++) {
          warnEl.appendChild(h('div', null, warns[wi]));
        }
        warnEl.hidden = false;
        if (warnWasHidden) {
          setTimeout(function () {
            if (!warnEl.hidden) flashRarityWarnEl(warnEl);
          }, 0);
        }
      }
    }

    function onCondInput(which) {
      var input = which === 'rare' ? rareCtl.input : legendCtl.input;
      var key = which === 'rare' ? 'rare_cond' : 'legend_cond';
      var n = parseFloat(input.value);
      cfg.fields[key] = isFinite(n) ? n : input.value;
      notifyDirty(cfg);
      update();
    }

    function onCondChange(which) {
      var rare = clampRate(cfg.fields.rare_cond, 25);
      var legend = clampRate(cfg.fields.legend_cond, 10);
      if (!isRankModeOn(cfg)) {
        if (which === 'rare') {
          if (legend > rare) legend = rare;
        } else {
          if (rare < legend) rare = legend;
        }
      }
      cfg.fields.rare_cond = rare;
      cfg.fields.legend_cond = legend;
      rareCtl.input.value = fmtRate(rare);
      legendCtl.input.value = fmtRate(legend);
      notifyDirty(cfg);
      update();
    }

    rareCtl.input.addEventListener('input', function () { onCondInput('rare'); });
    legendCtl.input.addEventListener('input', function () { onCondInput('legend'); });
    rareCtl.input.addEventListener('change', function () { onCondChange('rare'); });
    legendCtl.input.addEventListener('change', function () { onCondChange('legend'); });

    update();
    return wrap;
  }

  function renderDialog() {
    var pack = currentPack;
    var cfg = currentCfg;
    currentRarityWarns = [];
    bodyEl.innerHTML = '';

    bodyEl.appendChild(h('div', 'tp-notice', '提示：此处仅可配置主题包的基础参数，更详细的配置仍需在 SteamNotifierHooray 中配置。'));

    var top = h('div', 'tp-top');
    var nameRow = h('div', 'tp-name-row');
    var nameLb = h('label', 'tp-label', '主题包文件名');
    attachTip(nameLb, '导出的主题包文件名（不含扩展名）\n - 可用「随游戏切换主题」在名称后追加 _AppID');
    nameRow.appendChild(nameLb);
    var nameIn = document.createElement('input');
    nameIn.type = 'text';
    nameIn.className = 'text tp-fn';
    nameIn.spellcheck = false;
    nameIn.value = cfg.name || '';
    nameRow.appendChild(nameIn);
    nameRow.appendChild(h('span', 'tp-ext', pack.ext));

    var appid = String((M.state.achievements && M.state.achievements.appid) || '');
    var projName = (SNH.ui && SNH.ui.getProjectName) ? SNH.ui.getProjectName() : '';
    var projIsDefault = (SNH.ui && SNH.ui.isDefaultProjectName) ? SNH.ui.isDefaultProjectName() : !projName;
    var useProjBtn = h('button', 'mini tp-use-proj', '使用工程名称');
    useProjBtn.type = 'button';
    useProjBtn.disabled = !!projIsDefault;
    useProjBtn.title = projIsDefault
      ? '请先在顶栏双击工程名称完成命名'
      : '使用当前工程名称「' + projName + '」作为主题包文件名（自动带上「' + pack.short + '」前缀）';
    var swBtn = h('button', 'mini tp-switch', '随游戏切换主题');
    swBtn.type = 'button';
    function syncSwitch() {
      var suffix = appid ? ('_' + appid) : '';
      var on = !!suffix && nameIn.value.slice(-suffix.length) === suffix;
      swBtn.classList.toggle('on', on);
      swBtn.disabled = !appid;
      swBtn.title = appid
        ? (on ? '再次点击取消名称后的 _' + appid : '点击在名称后添加 _' + appid + '（程序按游戏自动切换主题）')
        : '需要先在「配置成就」中配置 AppID';
    }
    swBtn.addEventListener('click', function () {
      if (!appid) {
        toast('请先在「配置成就」中配置 AppID', 'err');
        return;
      }
      var suffix = '_' + appid;
      var cur = String(nameIn.value || '');
      if (cur.slice(-suffix.length) === suffix) cur = cur.slice(0, -suffix.length);
      else cur = cur + suffix;
      nameIn.value = cur;
      cfg.name = cur;
      syncSwitch();
      notifyDirty(cfg);
    });
    useProjBtn.addEventListener('click', function () {
      var pn = (SNH.ui && SNH.ui.getProjectName) ? SNH.ui.getProjectName() : '';
      var isDef = (SNH.ui && SNH.ui.isDefaultProjectName) ? SNH.ui.isDefaultProjectName() : !pn;
      if (isDef || !pn) {
        toast('请先在顶栏双击工程名称完成命名', 'err');
        return;
      }
      var base = '「' + pack.short + '」' + pn;
      var suffix = appid ? ('_' + appid) : '';
      var cur = String(nameIn.value || '');
      var suffixOn = !!suffix && cur.slice(-suffix.length) === suffix;
      var next = base + (suffixOn ? suffix : '');
      nameIn.value = next;
      cfg.name = next;
      syncSwitch();
      notifyDirty(cfg);
    });
    nameIn.addEventListener('input', function () {
      cfg.name = nameIn.value;
      syncSwitch();
      notifyDirty(cfg);
    });
    nameRow.appendChild(useProjBtn);
    nameRow.appendChild(swBtn);
    top.appendChild(nameRow);
    syncSwitch();

    var descRow = h('div', 'tp-field');
    var descHead = h('div', 'tp-desc-head');
    var descLb = h('label', 'tp-label', '主题简介（description）');
    attachTip(descLb, '显示在主题包简介中的说明文字\n - 可填写主题说明、作者署名等，支持换行\n - 打包时会自动转换为主程序识别的 \\n');
    descHead.appendChild(descLb);
    var quickDescBtn = h('button', 'mini tp-quick-desc', '工程名填入简介');
    quickDescBtn.type = 'button';
    quickDescBtn.disabled = !!projIsDefault;
    quickDescBtn.title = projIsDefault
      ? '请先在顶栏双击工程名称完成命名'
      : '填入「《' + projName + '》' + pack.short + '主题 / 作者：」';
    descHead.appendChild(quickDescBtn);
    descRow.appendChild(descHead);
    var ta = document.createElement('textarea');
    ta.className = 'text tp-desc';
    ta.rows = 2;
    ta.placeholder = '可填写主题说明、作者署名等，支持换行。';
    ta.value = cfg.description || '';
    ta.addEventListener('input', function () {
      cfg.description = ta.value;
      notifyDirty(cfg);
    });
    quickDescBtn.addEventListener('click', function () {
      var pn = (SNH.ui && SNH.ui.getProjectName) ? SNH.ui.getProjectName() : '';
      var isDef = (SNH.ui && SNH.ui.isDefaultProjectName) ? SNH.ui.isDefaultProjectName() : !pn;
      if (isDef || !pn) {
        toast('请先在顶栏双击工程名称完成命名', 'err');
        return;
      }
      var text = '《' + pn + '》' + pack.short + '主题\n作者：';
      ta.value = text;
      cfg.description = text;
      notifyDirty(cfg);
      ta.focus();
      ta.setSelectionRange(text.length, text.length);
    });
    descRow.appendChild(ta);
    top.appendChild(descRow);
    bodyEl.appendChild(top);

    bodyEl.appendChild(h('div', 'tp-hint', '以下字段与 SNH 主程序模板一致，可直接修改；支持 {AchName}、{AchDesc}、{TransparentIcon} 等占位符。'));

    if (pack.type === 'achievement') bodyEl.appendChild(buildRarityPanel(cfg));

    var sec0 = h('section', 'tp-section');
    sec0.appendChild(h('h4', null, '通知设置'));
    var grid0 = h('div', 'tp-grid');
    var checks0 = h('div', 'tp-checks-row');
    pack.common.forEach(function (def) {
      if (def.rarityRow) return;
      if (def.type === 'bool') addFieldControl(checks0, def, cfg);
      else addFieldControl(grid0, def, cfg);
    });
    sec0.appendChild(grid0);
    if (checks0.children.length) sec0.appendChild(checks0);
    bodyEl.appendChild(sec0);

    pack.slots.forEach(function (slot) {
      var sec = h('section', 'tp-section');
      sec.appendChild(h('h4', null, slot.label));
      var grid = h('div', 'tp-grid');
      slot.fields.forEach(function (def) { addFieldControl(grid, def, cfg); });
      var bgRow = h('div', 'tp-field');
      var bgLb = h('label', 'tp-label', '背景文件名（同步到组）');
      attachTip(bgLb, pack.type === 'startup'
        ? '启动通知背景推荐分辨率 1230×396 或等比例图片\n - 动图 GIF 推荐分辨率 820×264'
        : '通知背景推荐分辨率 1368×318 或等比例图片\n - 动图 GIF 推荐分辨率 912×212');
      bgRow.appendChild(bgLb);
      var slotDoc = findSlot(M.doc(), slot.key);
      var bgIn = document.createElement('input');
      bgIn.type = 'text';
      bgIn.className = 'text tp-input tp-bg-in';
      bgIn.spellcheck = false;
      bgIn.value = slotBgName(slotDoc, slot.bg);
      bgIn.addEventListener('focus', function () {
        if (SNH.ui && SNH.ui.beginSlotFileEdit) SNH.ui.beginSlotFileEdit();
      });
      bgIn.addEventListener('input', function () {
        var base = cleanBase(bgIn.value);
        if (!base) return;
        if (slotDoc && SNH.ui && SNH.ui.setSlotFile) SNH.ui.setSlotFile(slotDoc.id, base);
      });
      bgIn.addEventListener('change', function () {
        var base = cleanBase(bgIn.value);
        if (base) {
          bgIn.value = base + '.png';
          if (slotDoc && SNH.ui && SNH.ui.setSlotFile) SNH.ui.setSlotFile(slotDoc.id, base);
        }
        if (SNH.ui && SNH.ui.endSlotFileEdit) SNH.ui.endSlotFileEdit();
      });
      bgIn.addEventListener('blur', function () {
        if (SNH.ui && SNH.ui.endSlotFileEdit) SNH.ui.endSlotFileEdit();
      });
      bgRow.appendChild(bgIn);
      grid.appendChild(bgRow);
      sec.appendChild(grid);
      bodyEl.appendChild(sec);
    });

    var actions = h('div', 'tp-actions');
    var resetBtn = h('button', 'btn', '恢复默认配置');
    resetBtn.type = 'button';
    resetBtn.title = '恢复为 SNH 常用默认模板字段（保留文件名）';
    resetBtn.addEventListener('click', function () {
      cfg.fields = pack.defaults();
      cfg.description = '';
      notifyDirty(cfg);
      renderDialog();
    });
    var cancelBtn = h('button', 'btn', '取消');
    cancelBtn.type = 'button';
    cancelBtn.addEventListener('click', closeDialog);
    var exportBtn = h('button', 'btn primary', '导出主题包');
    exportBtn.type = 'button';
    exportBtn.addEventListener('click', doExport);
    actions.appendChild(resetBtn);
    actions.appendChild(cancelBtn);
    actions.appendChild(exportBtn);
    bodyEl.appendChild(actions);
  }

  function openDialog() {
    var tplId = M.state.templateId;
    var pack = PACKS[tplId];
    if (!pack) {
      toast('主题海报不支持导出主题包');
      return;
    }
    ensureModal();
    currentPack = pack;
    if (!saved[tplId]) saved[tplId] = defaultCfg(pack);
    currentCfg = saved[tplId];
    titleTextEl.textContent = '导出' + pack.short + '主题包';
    chipEl.textContent = pack.ext;
    renderDialog();
    modalEl.hidden = false;
  }

  function camelValue(def, raw) {
    if (def.type === 'bool') return !!raw;
    if (def.type === 'select') {
      var n = parseInt(raw, 10);
      return isNaN(n) ? 0 : n;
    }
    if (def.type === 'percent255') {
      var pv = parseFloat(raw);
      if (isNaN(pv)) pv = 0;
      pv = Math.max(0, Math.min(255, pv));
      return Math.round(pv);
    }
    if (def.type === 'int' || def.type === 'float') {
      var v = parseFloat(raw);
      if (isNaN(v)) v = 0;
      if (def.min !== undefined) v = Math.max(def.min, v);
      if (def.max !== undefined) v = Math.min(def.max, v);
      return def.type === 'int' ? Math.round(v) : v;
    }
    return raw === undefined || raw === null ? '' : String(raw);
  }

  function collectFields(pack, cfg, bgNames) {
    var out = {};
    pack.common.forEach(function (def) { out[def.key] = camelValue(def, cfg.fields[def.key]); });
    pack.slots.forEach(function (slot) {
      slot.fields.forEach(function (def) { out[def.key] = camelValue(def, cfg.fields[def.key]); });
      out[slot.bgField] = (bgNames && bgNames[slot.key]) || slot.bg;
    });
    return out;
  }

  function doExport() {
    var pack = currentPack;
    var cfg = currentCfg;
    if (SNH.ui && SNH.ui.endSlotFileEdit) SNH.ui.endSlotFileEdit();
    if (pack.type === 'achievement') {
      var rare = clampRate(cfg.fields.rare_cond, 25);
      var legend = clampRate(cfg.fields.legend_cond, 10);
      if (!isRankModeOn(cfg) && rare < legend) rare = legend;
      cfg.fields.rare_cond = rare;
      cfg.fields.legend_cond = legend;
      if (currentRarityWarns.length) {
        var okExport = window.confirm('当前成就稀有度设置可能不合适：\n' + currentRarityWarns.join('\n') +
          '\n\n继续导出后，对应稀有度通知可能不会触发。确定仍然继续导出？');
        if (!okExport) {
          var warnNode = modalEl ? modalEl.querySelector('.tp-rarity-warn') : null;
          if (warnNode) {
            if (warnNode.scrollIntoView) warnNode.scrollIntoView({ behavior: 'smooth', block: 'center' });
            flashRarityWarnEl(warnNode);
          }
          return;
        }
      }
    }
    var base = String(cfg.name || '').trim() || ('「' + pack.short + '」SNH主题');
    base = base.replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').trim() || ('「' + pack.short + '」SNH主题');
    var doc = M.doc();
    var bgNames = {};
    var entries = [];
    var jobs = pack.slots.map(function (s) {
      var slot = findSlot(doc, s.key);
      if (!slot) slot = doc.slots[0];
      var bgName = slotBgName(slot, s.bg);
      bgNames[s.key] = bgName;
      var cv = R.composeExport(slot, doc);
      return canvasToPngBytes(cv).then(function (bytes) {
        entries.push({ name: 'assets/NotifyBackgrounds/' + bgName, data: bytes });
      });
    });
    Promise.all(jobs).then(function () {
      var obj = {
        template: 1,
        type: pack.type,
        // SNH 主程序按字面 \n 占位识别换行，打包时把真实回车换行转换为 \n
        description: String(cfg.description || '').replace(/\r\n?|\n/g, '\\n'),
        fields: collectFields(pack, cfg, bgNames)
      };
      var jsonBytes = new TextEncoder().encode(JSON.stringify(obj, null, 2));
      entries.unshift({ name: 'template.json', data: jsonBytes });
      return buildZipBytes(entries);
    }).then(function (zip) {
      var fname = base + pack.ext;
      downloadBlob(new Blob([zip], { type: 'application/zip' }), fname);
      toast('已导出主题包 ' + fname);
      closeDialog();
    }).catch(function (err) {
      var detail = err && err.message ? err.message : '未知错误';
      var tip = /内存|memory|quota|allocation/i.test(detail)
        ? '（可能是内存不足：可减少图片尺寸或关闭其他标签页后重试）'
        : /编码|encode|canvas|toBlob|toDataURL/i.test(detail)
          ? '（图片编码失败：可先尝试「导出当前」保存 PNG，检查图片是否正常后再重试）'
          : '（可先尝试单独「导出当前」保存图片，或保存工程后刷新页面重试）';
      toast('主题包导出失败：' + detail + tip, 'err');
    });
  }

  SNH.themepack = {
    open: openDialog,
    close: closeDialog,
    getSaved: getSavedConfigs,
    setSaved: setSavedConfigs
  };

  var btn = document.getElementById('btnExportTheme');
  if (btn) btn.addEventListener('click', openDialog);
})();
