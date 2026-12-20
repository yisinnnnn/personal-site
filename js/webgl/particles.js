// M1 封面粒子人像：采样 photo.jpg 像素 → 粒子聚合成像，鼠标扰动散开，滚动时消散
window.createParticles = function(THREE) {
  const scene = new THREE.Scene();
  const camera = new THREE.Camera();
  const uniforms = {
    uTime: { value: 0 },
    uIntro: { value: 0 },
    uFade: { value: 1 },
    uMouse: { value: new THREE.Vector2(1e5, 1e5) },
    uRes: { value: new THREE.Vector2(1, 1) },
    uSize: { value: 2.2 }
  };
  const host = document.querySelector('.cover-right');
  let points = null;
  let geom = null;
  let base = null; // {u,v,delay,color} 归一化数据
  let ready = false;

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      precision highp float;
      // position 内置属性复用为：x,y 屏幕像素；z 入场延迟
      attribute vec2 aRand;
      attribute vec3 aColor;
      uniform float uTime, uIntro, uFade, uSize;
      uniform vec2 uMouse, uRes;
      varying vec3 vColor; varying float vAlpha;
      void main(){
        float p = clamp((uIntro - position.z) / 0.7, 0.0, 1.0);
        p = p * p * (3.0 - 2.0 * p);
        vec2 start = aRand * uRes;
        vec2 pos = mix(start, position.xy, p);
        // 呼吸感微浮
        pos += vec2(sin(uTime * 0.9 + aRand.x * 6.283),
                    cos(uTime * 0.8 + aRand.y * 6.283)) * 1.6;
        // 鼠标扰动散开
        vec2 d = pos - uMouse;
        float md = length(d);
        pos += normalize(d + vec2(0.0001)) * smoothstep(150.0, 0.0, md) * 55.0;
        vec2 clip = pos / uRes * 2.0 - 1.0;
        clip.y = -clip.y;
        gl_Position = vec4(clip, 0.0, 1.0);
        gl_PointSize = uSize * (0.7 + aRand.y * 0.8);
        vColor = aColor;
        vAlpha = p * uFade;
      }
    `,
    fragmentShader: `
      precision highp float;
      varying vec3 vColor; varying float vAlpha;
      void main(){
        float r = length(gl_PointCoord - 0.5);
        if(r > 0.5) discard;
        float a = smoothstep(0.5, 0.15, r);
        gl_FragColor = vec4(vColor, a * vAlpha);
      }
    `
  });

  function build(img) {
    const mobile = window.innerWidth < 820;
    const sw = mobile ? 90 : 130;
    const ratio = (img.height / img.width) || 1.4;
    const sh = Math.max(2, Math.round(sw * ratio));
    const c = document.createElement('canvas');
    c.width = sw; c.height = sh;
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0, sw, sh);
    const data = ctx.getImageData(0, 0, sw, sh).data;
    const us = [], vs = [], delays = [], cols = [];
    const GOLD = [0.909, 0.694, 0.29];
    for (let y = 0; y < sh; y++) {
      for (let x = 0; x < sw; x++) {
        const i = (y * sw + x) * 4;
        if (data[i + 3] < 120) continue;
        const r = data[i] / 255, g = data[i + 1] / 255, b = data[i + 2] / 255;
        const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        if (lum < 0.07) continue; // 跳过近黑背景
        // 降饱和后向琥珀金染色，保持双色调杂志感
        const sat = 0.5, mixK = 0.4;
        const rr = lum + (r - lum) * sat, gg = lum + (g - lum) * sat, bb = lum + (b - lum) * sat;
        cols.push(rr * (1 - mixK) + GOLD[0] * mixK,
                  gg * (1 - mixK) + GOLD[1] * mixK,
                  bb * (1 - mixK) + GOLD[2] * mixK);
        us.push(x / sw); vs.push(y / sh);
        delays.push(Math.random() * 0.8);
      }
    }
    const n = us.length;
    if (!n || !host) return;
    const maxN = mobile ? 4000 : 12000;
    const stride = Math.max(1, Math.ceil(n / maxN));
    const keep = [];
    for (let i = 0; i < n; i += stride) keep.push(i);
    const m = keep.length;
    const target = new Float32Array(m * 3);
    const rand = new Float32Array(m * 2);
    const color = new Float32Array(m * 3);
    const bu = new Float32Array(m), bv = new Float32Array(m), bd = new Float32Array(m);
    for (let j = 0; j < m; j++) {
      const i = keep[j];
      bu[j] = us[i]; bv[j] = vs[i]; bd[j] = delays[i];
      rand[j * 2] = Math.random(); rand[j * 2 + 1] = Math.random();
      color[j * 3] = cols[i * 3]; color[j * 3 + 1] = cols[i * 3 + 1]; color[j * 3 + 2] = cols[i * 3 + 2];
    }
    base = { bu, bv, bd, m };
    geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(target, 3));
    geom.setAttribute('aRand', new THREE.BufferAttribute(rand, 2));
    geom.setAttribute('aColor', new THREE.BufferAttribute(color, 3));
    points = new THREE.Points(geom, mat);
    points.frustumCulled = false;
    scene.add(points);
    resize();
    ready = true;
  }

  // 目标位置随视口换算为像素坐标
  function resize() {
    if (!ready || !host || !geom) return;
    const r = host.getBoundingClientRect();
    const attr = geom.attributes.position;
    for (let j = 0; j < base.m; j++) {
      attr.array[j * 3] = r.left + base.bu[j] * r.width;
      attr.array[j * 3 + 1] = r.top + base.bv[j] * r.height;
      attr.array[j * 3 + 2] = base.bd[j];
    }
    attr.needsUpdate = true;
    uniforms.uRes.value.set(window.innerWidth, window.innerHeight);
  }

  function update(t, dt, pointer) {
    uniforms.uTime.value = t;
    uniforms.uIntro.value = Math.min(uniforms.uIntro.value + dt, 1.6);
    uniforms.uMouse.value.set(pointer.x, pointer.y);
    // 淡入淡出基于人像区域实际视口位置（兼容窄屏上下堆叠布局）
    let fade = 0;
    if (host) {
      const r = host.getBoundingClientRect();
      const vh = window.innerHeight;
      const inTop = Math.min(Math.max((vh - r.top) / (vh * 0.4), 0), 1);
      const inBottom = Math.min(Math.max(r.bottom / (vh * 0.4), 0), 1);
      fade = Math.min(inTop, inBottom);
    }
    uniforms.uFade.value = fade;
  }

  const img = new Image();
  img.onload = function () { build(img); };
  img.onerror = function () { /* 图片缺失则静默降级，保留 2D 粒子 */ };
  img.src = window.PORTRAIT_SRC || './photo.jpg'; // base64 内嵌，file:// 下不被画布污染拦截

  return {
    scene, camera,
    get ready() { return ready; },
    get fade() { return uniforms.uFade.value; },
    get intro() { return uniforms.uIntro.value; },
    get count() { return base ? base.m : 0; },
    resize, update
  };
}
