/* ===== SNH Backdrop Studio · 交互与界面 · 成就通知配置 ===== */
(function () {
  'use strict';

  var SNH = window.SNH;
  var M = SNH.model;
  var R = SNH.render;
  var _ = (SNH._ui = SNH._ui || {});
  var autosave = _.autosave;
  var h = _.h;
  var refreshThumbs = _.refreshThumbs;
  var schedulePaint = _.schedulePaint;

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

  _.closeAchConfig = closeAchConfig;
  _.openAchConfig = openAchConfig;
})();
