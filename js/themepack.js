/* ===== SNH Backdrop Studio · 导出 SNH 主题包（.sna / .snf / .sns） ===== */
(function () {
  'use strict';

  var SNH = window.SNH;
  var M = SNH.model;
  var R = SNH.render;

  var POS_OPTS = [
    ['0', '左上角'],
    ['1', '顶部居中'],
    ['2', '右上角'],
    ['3', '左下角'],
    ['4', '底部居中'],
    ['5', '右下角']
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
        { key: 'animation', label: '弹窗动画（0-15）', type: 'int', min: 0, max: 15, step: 1 },
        { key: 'position', label: '弹窗位置', type: 'select', options: POS_OPTS },
        { key: 'distance', label: '弹窗边距', type: 'float', min: 0, max: 50, step: 0.5 },
        { key: 'duration', label: '显示时长（秒）', type: 'float', min: 1, max: 20, step: 0.5 },
        { key: 'darkness', label: '背景暗度（0-255）', type: 'int', min: 0, max: 255, step: 1 },
        { key: 'rare_cond', label: '稀有成就条件（<%）', type: 'float', min: 0, max: 100, step: 0.1 },
        { key: 'legend_cond', label: '传说成就条件（<%）', type: 'float', min: 0, max: 100, step: 0.1 },
        { key: 'gif', label: '右侧图标支持 GIF', type: 'bool' },
        { key: 'right_circular_icon', label: '右侧圆形图标', type: 'bool' },
        { key: 'background_gif', label: '通知背景支持 GIF', type: 'bool' }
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
          rare_cond: 25.0, legend_cond: 10.0,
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
        { key: 'animation', label: '弹窗动画（0-15）', type: 'int', min: 0, max: 15, step: 1 },
        { key: 'position', label: '弹窗位置', type: 'select', options: POS_OPTS },
        { key: 'distance', label: '弹窗边距', type: 'float', min: 0, max: 50, step: 0.5 },
        { key: 'duration', label: '显示时长（秒）', type: 'float', min: 1, max: 20, step: 0.5 },
        { key: 'darkness', label: '背景暗度（0-255）', type: 'int', min: 0, max: 255, step: 1 },
        { key: 'cooldown', label: '冷却时间（秒）', type: 'int', min: 0, max: 7200, step: 1 },
        { key: 'gif', label: '右侧图标支持 GIF', type: 'bool' },
        { key: 'right_circular_icon', label: '右侧圆形图标', type: 'bool' },
        { key: 'background_gif', label: '通知背景支持 GIF', type: 'bool' }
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
        { key: 'animation', label: '弹窗动画（0-15）', type: 'int', min: 0, max: 15, step: 1 },
        { key: 'position', label: '弹窗位置', type: 'select', options: POS_OPTS },
        { key: 'distance', label: '弹窗边距', type: 'float', min: 0, max: 50, step: 0.5 },
        { key: 'duration', label: '显示时长（秒）', type: 'float', min: 1, max: 20, step: 0.5 },
        { key: 'darkness', label: '背景暗度（0-255）', type: 'int', min: 0, max: 255, step: 1 },
        { key: 'gif', label: '通知图标支持 GIF', type: 'bool' },
        { key: 'circular_icon', label: '圆形图标', type: 'bool' },
        { key: 'background_gif', label: '通知背景支持 GIF', type: 'bool' },
        { key: 'show_friends', label: '显示同玩好友数', type: 'bool' }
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
      grid.appendChild(cw);
      return;
    }
    var row = h('div', 'tp-field');
    var lb = h('label', 'tp-label', def.label);
    if (def.tip) {
      var tip = h('span', 'tp-tip', '?');
      tip.title = def.tip;
      lb.appendChild(tip);
    }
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

  function renderDialog() {
    var pack = currentPack;
    var cfg = currentCfg;
    bodyEl.innerHTML = '';

    bodyEl.appendChild(h('div', 'tp-notice', '提示：此处仅可配置主题包的基础参数，更详细的配置仍需在 SteamNotifierHooray 中配置。'));

    var top = h('div', 'tp-top');
    var nameRow = h('div', 'tp-name-row');
    nameRow.appendChild(h('label', 'tp-label', '主题包文件名'));
    var nameIn = document.createElement('input');
    nameIn.type = 'text';
    nameIn.className = 'text tp-fn';
    nameIn.spellcheck = false;
    nameIn.value = cfg.name || '';
    nameRow.appendChild(nameIn);
    nameRow.appendChild(h('span', 'tp-ext', pack.ext));

    var appid = String((M.state.achievements && M.state.achievements.appid) || '');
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
    nameIn.addEventListener('input', function () {
      cfg.name = nameIn.value;
      syncSwitch();
      notifyDirty(cfg);
    });
    nameRow.appendChild(swBtn);
    top.appendChild(nameRow);
    syncSwitch();

    var descRow = h('div', 'tp-field');
    descRow.appendChild(h('label', 'tp-label', '主题简介（description）'));
    var ta = document.createElement('textarea');
    ta.className = 'text tp-desc';
    ta.rows = 2;
    ta.placeholder = '可填写主题说明、作者署名等，支持 \\n 换行';
    ta.value = cfg.description || '';
    ta.addEventListener('input', function () {
      cfg.description = ta.value;
      notifyDirty(cfg);
    });
    descRow.appendChild(ta);
    top.appendChild(descRow);
    bodyEl.appendChild(top);

    bodyEl.appendChild(h('div', 'tp-hint', '以下字段与 SNH 主程序模板一致，可直接修改；支持 {AchName}、{AchDesc}、{TransparentIcon} 等占位符。'));

    var sec0 = h('section', 'tp-section');
    sec0.appendChild(h('h4', null, '通用设置'));
    var grid0 = h('div', 'tp-grid');
    pack.common.forEach(function (def) { addFieldControl(grid0, def, cfg); });
    sec0.appendChild(grid0);
    bodyEl.appendChild(sec0);

    pack.slots.forEach(function (slot) {
      var sec = h('section', 'tp-section');
      sec.appendChild(h('h4', null, slot.label));
      var grid = h('div', 'tp-grid');
      slot.fields.forEach(function (def) { addFieldControl(grid, def, cfg); });
      var bgRow = h('div', 'tp-field');
      bgRow.appendChild(h('label', 'tp-label', '背景文件名（同步到组）'));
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
        description: String(cfg.description || ''),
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
      toast('主题包导出失败：' + (err && err.message ? err.message : '未知错误'), 'err');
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
