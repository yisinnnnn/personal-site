// M2 全站背景流场：琥珀金 fbm 噪声，极低透明度，贴合杂志暗金调性
window.createBg = function(THREE) {
  const scene = new THREE.Scene();
  const camera = new THREE.Camera(); // 顶点着色器直接输出裁剪空间，无需真实相机
  const uniforms = {
    uTime: { value: 0 },
    uRes: { value: new THREE.Vector2(1, 1) }
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    vertexShader: `
      void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }
    `,
    fragmentShader: `
      precision highp float;
      uniform float uTime; uniform vec2 uRes;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p){
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
                   mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      float fbm(vec2 p){
        float v = 0.0, a = 0.5;
        for(int k = 0; k < 4; k++){ v += a * noise(p); p *= 2.03; a *= 0.5; }
        return v;
      }
      void main(){
        vec2 uv = gl_FragCoord.xy / uRes;
        vec2 p = uv * 3.0; p.x *= uRes.x / uRes.y;
        float t = uTime * 0.05;
        float n = fbm(p + vec2(t, -t * 0.7) + fbm(p * 1.7 - t * 0.4));
        float g = smoothstep(0.45, 0.95, n);
        vec3 gold = vec3(0.909, 0.694, 0.290); // #E8B14A
        gl_FragColor = vec4(gold, g * 0.05);   // 点缀级透明度，不抢内容
      }
    `
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  quad.frustumCulled = false;
  scene.add(quad);
  return {
    scene,
    camera,
    resize(w, h) { uniforms.uRes.value.set(w, h); },
    update(t) { uniforms.uTime.value = t; }
  };
}
