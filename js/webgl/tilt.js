// M4 卡片 3D 悬浮：指针跟随 tilt 视差（纯 CSS transform，零 WebGL 开销）
(function () {
  'use strict';
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (window.innerWidth < 820) return;

  function attach(el) {
    el.addEventListener('pointermove', function (e) {
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5;
      const py = (e.clientY - r.top) / r.height - 0.5;
      el.style.transform = 'perspective(700px) rotateX(' + (-py * 7).toFixed(2) +
        'deg) rotateY(' + (px * 9).toFixed(2) + 'deg) translateY(-6px) scale(1.015)';
    });
    el.addEventListener('pointerleave', function () { el.style.transform = ''; });
  }

  function init() {
    document.querySelectorAll('.work-item, .cert-card').forEach(attach);
    document.documentElement.dataset.tilt = 'on';
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else { init(); }
})();
