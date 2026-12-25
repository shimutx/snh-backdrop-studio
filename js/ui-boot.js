/* ===== SNH Backdrop Studio · 交互与界面 · 启动入口 ===== */
(function () {
  'use strict';

  var SNH = window.SNH;
  var init = SNH._ui.init;
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
