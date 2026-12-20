// M3 项目区滚动 3D：碎片化二十面体雕塑，滚动驱动悬浮 + 拆分重组
window.createSculpture = function(THREE) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 50);
  camera.position.set(0, 0, 5.2); // 拉远，保证完全拆分态碎片仍在视野内
  const group = new THREE.Group();
  scene.add(group);

  const mat = new THREE.MeshStandardMaterial({
    color: 0xE8B14A, metalness: 0.35, roughness: 0.5, flatShading: true,
    emissive: 0xE8B14A, emissiveIntensity: 0.45 // 保证任意光照/任意滚动进度下碎片都清晰可见
  });
  const src = new THREE.IcosahedronGeometry(1.15, 1); // 该几何体本身即非索引
  const pos = src.attributes.position;
  const shards = [];
  const v = (i) => new THREE.Vector3().fromBufferAttribute(pos, i);
  for (let i = 0; i < pos.count; i += 3) {
    const a = v(i), b = v(i + 1), c = v(i + 2);
    const cent = a.clone().add(b).add(c).multiplyScalar(1 / 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([
      a.x - cent.x, a.y - cent.y, a.z - cent.z,
      b.x - cent.x, b.y - cent.y, b.z - cent.z,
      c.x - cent.x, c.y - cent.y, c.z - cent.z
    ], 3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    m.position.copy(cent);
    const dir = cent.clone().normalize().add(
      new THREE.Vector3((Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.3)
    ).normalize();
    const axis = new THREE.Vector3(Math.random(), Math.random(), Math.random()).normalize();
    shards.push({ m, cent, dir, axis, spin: 0.5 + Math.random() });
    group.add(m);
  }

  scene.add(new THREE.AmbientLight(0xF5F1E8, 0.7));
  const key = new THREE.DirectionalLight(0xF5F1E8, 1.2);
  key.position.set(2, 3, 4);
  scene.add(key);
  const rim = new THREE.PointLight(0xE8B14A, 1.2, 22); // r149 传统光照单位
  rim.position.set(-2.5, -1.5, 2.5);
  scene.add(rim);

  const stage = document.getElementById('workStage');

  // 返回舞台区域（屏幕坐标）与滚动进度 p：0 未进入 → 1 已滚过
  function rect() {
    if (!stage) return null;
    const r = stage.getBoundingClientRect();
    if (r.width < 10 || r.height < 10) return null;
    const vh = window.innerHeight;
    const p = Math.min(Math.max((vh - r.top) / (vh + r.height), 0), 1);
    return { x: r.left, y: r.top, w: r.width, h: r.height, p };
  }

  function update(t, info) {
    const p = info ? info.p : 0;
    const e = Math.sin(p * Math.PI); // 中段完全拆分，两端复位聚合
    group.rotation.y = t * 0.3 + p * 2.2;
    group.rotation.x = 0.35 + p * 0.4;
    group.position.y = Math.sin(t * 0.7) * 0.08;
    for (const s of shards) {
      s.m.position.copy(s.cent).addScaledVector(s.dir, e * 0.5); // 收窄爆炸半径
      s.m.rotation.set(s.axis.x * e * 2.4 * s.spin, s.axis.y * e * 2.4 * s.spin, s.axis.z * e * 2.4 * s.spin);
    }
  }

  function resize(w, h) {
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  // ===== 独立小渲染器：直接画进舞台内 canvas，避免 scissor 坐标换算 =====
  const sculptCanvas = document.getElementById('gl-sculpt');
  let renderer = null;
  if (sculptCanvas) {
    try {
      renderer = new THREE.WebGLRenderer({ canvas: sculptCanvas, antialias: true, alpha: true });
      renderer.setClearColor(0x000000, 0);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    } catch (e) { renderer = null; }
  }
  if (renderer) {
    let running = false, tt = 0, lastNow = performance.now();
    let curW = 0, curH = 0;
    const dbg = { running: false, frames: 0, lastInfo: null, lastError: null };
    window.__sculptDebug = dbg;
    function loop(now) {
      if (!running) return;
      try {
        const dt = Math.min((now - lastNow) / 1000, 0.05);
        lastNow = now; tt += dt;
        const info = rect();
        const vh = window.innerHeight;
        const onscreen = info && info.y < vh && info.y + info.h > 0;
        dbg.frames++; dbg.lastInfo = info ? [Math.round(info.x), Math.round(info.y), Math.round(info.w), Math.round(info.h), +info.p.toFixed(2)] : null;
        if (onscreen) {
          if (info.w !== curW || info.h !== curH) {
            curW = info.w; curH = info.h;
            renderer.setSize(info.w, info.h, false);
            resize(info.w, info.h);
          }
          update(tt, info);
          renderer.render(scene, camera);
        }
      } catch (e) { dbg.lastError = e.message; }
      requestAnimationFrame(loop);
    }
    function start() { if (!running) { running = true; dbg.running = true; lastNow = performance.now(); requestAnimationFrame(loop); } }
    function stop() { running = false; dbg.running = false; }
    start(); // 常开循环：离屏帧自动跳过渲染，无需 IO（部分环境 IO 不可靠）
    document.addEventListener('visibilitychange', function () { document.hidden ? stop() : start(); });
  } else {
    window.__sculptDebug = { noRenderer: true, hasCanvas: !!sculptCanvas };
  }

  return { scene, camera, rect, update, resize };
}

// 自启动：classic 脚本顺序中 three.min.js 先于本文件加载
if (window.THREE && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  window.createSculpture(window.THREE);
}
