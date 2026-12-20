// WebGL 总控：单渲染器 + 单全屏 canvas，scissor 分区渲染三个场景；离屏即暂停
// classic 脚本版：依赖 three.min.js 与各模块文件的加载顺序
(function () {
  'use strict';
  const THREE = window.THREE;
  const root = document.documentElement;
  if (!THREE) { root.dataset.gl = 'no-three'; return; }
  root.dataset.gl = 'init';

  // reduced-motion 检查必须在任何 Three.js 初始化之前
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    root.dataset.gl = 'reduced';
    console.info('[GL] reduced-motion 开启，跳过 WebGL');
    return;
  }
  const canvas = document.getElementById('gl-stage');
  if (!canvas) { root.dataset.gl = 'no-canvas'; return; }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (e) {
    root.dataset.gl = 'no-webgl';
    console.info('[GL] WebGL 不可用，保留 2D 粒子:', e.message);
    return; // WebGL 不可用 → 保留原 2D 粒子
  }
  renderer.setClearColor(0x000000, 0);
  renderer.autoClear = false;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

  const W = () => window.innerWidth;
  const H = () => window.innerHeight;
  function size() { renderer.setSize(W(), H(), false); }
  size();

  const bg = createBg(THREE);
  bg.resize(W(), H());
  const particles = createParticles(THREE);
  // 雕塑自带独立小 canvas 渲染循环（见 sculpture.js），此处不再介入

  // WebGL 就绪：停掉旧 2D 粒子循环并隐藏
  root.dataset.gl = 'ready';
  console.info('[GL] WebGL 就绪');
  window.__glReady = true;
  document.body.classList.add('gl-on');
  const old = document.getElementById('particles');
  if (old) old.style.display = 'none';

  const pointer = { x: 1e5, y: 1e5 };
  window.addEventListener('pointermove', function (e) {
    pointer.x = e.clientX; pointer.y = e.clientY;
  }, { passive: true });

  let pageVisible = !document.hidden;
  document.addEventListener('visibilitychange', function () {
    pageVisible = !document.hidden;
  });

  window.addEventListener('resize', function () {
    size(); bg.resize(W(), H()); particles.resize();
  }, { passive: true });

  const clock = new THREE.Clock();
  let t = 0;
  let lastError = null;
  // 调试钩子：控制台/验收可读，量化粒子状态
  window.__glDebug = function () {
    const pr = document.querySelector('.cover-right');
    const r = pr && pr.getBoundingClientRect();
    return {
      gl: document.documentElement.dataset.gl,
      particlesReady: particles.ready,
      count: particles.count,
      intro: +particles.intro.toFixed(2),
      fade: +particles.fade.toFixed(2),
      coverRect: r ? [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)] : null,
      scrollY: Math.round(window.scrollY),
      innerW: window.innerWidth,
      lastError: lastError
    };
  };
  function frame() {
    requestAnimationFrame(frame);
    if (!pageVisible) return;
    try {
      const dt = Math.min(clock.getDelta(), 0.05);
      t += dt;
      const vh = H();
      const scrollP = window.scrollY / vh;

    // 1) 全屏：背景流场
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, W(), vh);
    renderer.clear(true, true, true);
    bg.update(t);
    renderer.render(bg.scene, bg.camera);

    // 2) 全屏叠加：封面粒子（先 update 计算淡入淡出，再决定是否绘制）
    if (particles.ready) {
      particles.update(t, dt, pointer);
      if (particles.fade > 0.01) renderer.render(particles.scene, particles.camera);
    }
    } catch (e) { lastError = e.message; }
  }
  frame();
})();
