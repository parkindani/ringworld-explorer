import { craft } from "./ship.js";
import { nature } from "./nature.js";
import * as T from "three";
import {
  skyshader,
  landshader,
  seashader,
  vert,
  rockshader,
} from "./shaders.js";
const $ = (s) => document.getElementById(s),
  V = T.Vector3,
  PI = Math.PI,
  TAU = 2 * PI,
  R = 95000000 * 1609.344,
  W = 997000 * 1609.344,
  B = W / 2,
  C = TAU * R,
  WALL = 1609344,
  clamp = (a, b, c) => Math.max(b, Math.min(a, c)),
  mix = (a, b, x) => a + (b - a) * x,
  sat = (x) => clamp(x, 0, 1),
  smooth = (a, b, x) => {
    let f = sat((x - a) / (b - a));
    return f * f * (3 - 2 * f);
  },
  wrap = (s, c = C) => s - Math.floor(s / c + 0.5) * c;
const view = $("view");
let renderer;
try {
  renderer = new T.WebGLRenderer({
    canvas: view,
    antialias: true,
    logarithmicDepthBuffer: true,
    alpha: false,
    powerPreference: "high-performance",
  });
} catch (e) {
  document.body.innerHTML =
    '<p style="padding:5vw">WebGL 2를 실행할 수 없습니다. Chrome 또는 Safari에서 그래픽 가속을 켜고 파일을 다시 열어 주세요.</p>';
  throw e;
}
let cam = new T.PerspectiveCamera(57, 1, 0.06, 1600000),
  scene = new T.Scene(),
  skyScene = new T.Scene(),
  spaceCam = new T.Camera();
renderer.autoClear = false;
function rng(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    return (seed >>> 0) / 4294967296;
  };
}
const rand = rng(3387),
  bytes = Uint8Array.from({ length: 256 * 256 * 4 }, () => rand() * 256);
const tex = new T.DataTexture(bytes, 256, 256);
tex.wrapS = tex.wrapT = T.RepeatWrapping;
tex.magFilter = tex.minFilter = T.LinearFilter;
tex.needsUpdate = true;
function noise(x, y) {
  let i = Math.floor(x),
    j = Math.floor(y),
    a = x - i,
    b = y - j;
  a *= a * (3 - 2 * a);
  b *= b * (3 - 2 * b);
  let k = (i & 255) * 4,
    l = (j & 255) * 1024,
    m = (k + 4) & 1023,
    n = (l + 1024) & 262143;
  return (
    mix(
      mix(bytes[k + l], bytes[m + l], a),
      mix(bytes[k + n], bytes[m + n], a),
      b,
    ) / 255
  );
}
let X = 0,
  S = 0,
  H = 0,
  yaw = 0.055,
  pitch = 0.035,
  flight = false,
  t = 0,
  phase = 0,
  velocity = 0;
const period = (d) => C / (Math.round(C / (256 * d)) * 256),
  L = period(120000),
  M = period(24500),
  N = period(6400);
function continent(x, s) {
  return (
    noise(x / L + 18, s / L + 37) * 0.6 +
    noise(x / M + 19, s / M + 31) * 0.275 +
    noise(x / N + 25, s / N + 2) * 0.125
  );
}
function hill(x, s) {
  let r2 = x * x + s * s;
  let c = continent(x, s),
    m = noise(x / 3680, s / 3680),
    ridge = 1 - Math.abs(noise(x / 908 + 15, s / 908) * 2 - 1),
    f = noise(x / 243, s / 243) - 0.5,
    d = noise(x / 54, s / 54) - 0.5,
    g = noise(x / 12, s / 12) - 0.5;
  let h =
    (c - 0.485) * 3500 +
    3200 * Math.max(0, m - 0.45) * ridge * ridge +
    f * 220 +
    d * 35 +
    g * 4 +
    noise(x / 3, s / 3) -
    0.5;
  if (r2 < 4225e4) {
    let r = Math.sqrt(r2);
    let b =
      8 -
      0.55 * s -
      0.045 * x +
      f * 11 +
      d * 6 +
      g * 1.6 +
      (noise(x / 3, s / 3) - 0.5) * 0.42;
    b = mix(8 - 0.075 * s + 0.14 * g, b, smooth(10, 19, r));
    let valley =
      Math.abs(x + Math.sin(s * 0.003) * 44 + 0.045 * s) -
      135 -
      0.29 * Math.max(0, s);
    let mountain =
      (valley * 0.36 + f * 160 + d * 17 + g * 3) * (0.45 + ridge * 0.9) +
      Math.max(0, -s) * 0.19;
    let lake = Math.max(
      -62,
      Math.min(b, 25 + Math.max(0, -s - 100) * 0.065 + f * 12 + d * 4),
    );
    const erosion =
      (noise(x / 97 + s / 69, s / 166) - 0.5) * 27 +
      (noise(x / 35, s / 28) - 0.5) * 9;
    let land = Math.max(lake, mountain + erosion * smooth(48, 250, r));
    h = mix(land, h, smooth(2800, 6500, r));
  }
  if (s > 800)
    h = mix(
      h,
      -140,
      smooth(800, 2400, s) *
        smooth(0.42, 0.18, Math.abs(x) / s) *
        smooth(550000, 280000, s),
    );
  if (r2 < 400)
    h = mix(h, 7.28, smooth(5, 3.4, Math.hypot(x - 5.05, s - 11.65)));
  return h;
}
function floorAt(x, s) {
  let base = Math.max(0, hill(x, s));
  if (Math.abs(s - PEAK) > FOOT) return base;
  return Math.max(
    base,
    peakHeight(Math.hypot(x, s - PEAK), Math.atan2(s - PEAK, x)),
  );
}
H = hill(X, S) + 1.67;
let uni = {};
for (let [k, v] of Object.entries({
  tex,
  time: 0,
  light: 1,
  phase: 0,
  theta: 0,
  xpos: 0,
  alt: 0,
  high: 0,
  rot: new T.Matrix3(),
  fov: new T.Vector2(),
  eye: new V(),
  base: new T.Vector2(),
  offA: new T.Vector2(),
  offB: new T.Vector2(),
  offC: new T.Vector2(),
  scales: new V(L, M, N),
}))
  uni[k] = { value: v };
// Tileable relief: a ridged height map with derivatives and a separate grain channel.
// Generate mip levels once, so remote slopes and waves filter continuously with distance.
function reliefMap() {
  const n = 512,
    field = new Float32Array(n * n),
    out = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      let j = x + n * y,
        sum = 0,
        grain = 0;
      for (let k = 0; k < 7; k++) {
        const freq = 8 << k,
          scale = freq / n,
          amp = 0.3 * Math.pow(0.68, k);
        const a = x * scale,
          b = y * scale,
          ix = Math.floor(a),
          iy = Math.floor(b);
        const val = (i, l) =>
          bytes[
            ((((i % freq) + 43 * k) & 255) +
              (((l % freq) + 7 * k) & 255) * 256) *
              4 +
              2
          ] / 255;
        const value = mix(
          mix(val(ix, iy), val(ix + 1, iy), a - ix),
          mix(val(ix, iy + 1), val(ix + 1, iy + 1), a - ix),
          b - iy,
        );
        sum += amp * (1 - Math.abs(value * 2 - 1));
        grain += (value - 0.5) * (k + 1) * 0.044;
      }
      field[j] = sum;
      out[j * 4] = 255 * sat(sum);
      out[j * 4 + 3] = 255 * sat(0.5 + grain);
    }
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const j = x + n * y,
        read = (x, y) => field[(x & 511) + n * (y & 511)];
      out[j * 4 + 1] = 255 * sat(0.5 + (read(x - 1, y) - read(x + 1, y)) * 4.1);
      out[j * 4 + 2] = 255 * sat(0.5 + (read(x, y - 1) - read(x, y + 1)) * 4.1);
    }
  const m = new T.DataTexture(out, n, n);
  m.wrapS = m.wrapT = T.RepeatWrapping;
  m.magFilter = T.LinearFilter;
  m.minFilter = T.LinearMipmapLinearFilter;
  m.generateMipmaps = true;
  m.anisotropy = 4;
  m.needsUpdate = true;
  return m;
}
uni.relief = { value: reliefMap() };
const refl = new T.WebGLRenderTarget(960, 600),
  mirrorCam = cam.clone();
uni.reflectMap = { value: refl.texture };
uni.pixels = { value: new T.Vector2() };
uni.wet = { value: 0 };
const mat = (vs, fs, opts = {}) =>
  new T.ShaderMaterial({
    uniforms: uni,
    vertexShader: vs,
    fragmentShader: fs,
    ...opts,
  });
const sky = new T.Mesh(
  new T.PlaneGeometry(2, 2),
  mat(
    "varying vec2 v; void main(){v=position.xy;gl_Position=vec4(position.xy,1.,1.);}",
    skyshader,
    { depthWrite: false, depthTest: true },
  ),
);
sky.frustumCulled = false;
skyScene.add(sky);
const landmat = mat(vert, landshader, { side: T.DoubleSide }),
  seamat = mat(vert, seashader, { side: T.DoubleSide });
const sea = new T.Mesh(new T.PlaneGeometry(1, 1), seamat);
sea.rotation.x = -PI / 2;
sea.frustumCulled = false;
scene.add(sea);
const shadeRes = 2048,
  shadeTarget = new T.WebGLRenderTarget(shadeRes, shadeRes);
shadeTarget.depthTexture = new T.DepthTexture(
  shadeRes,
  shadeRes,
  T.UnsignedIntType,
);
const shadeCam = new T.OrthographicCamera(-82, 82, 82, -82, 1, 430),
  shadowMat = new T.MeshBasicMaterial({
    side: T.DoubleSide,
    colorWrite: false,
  });
uni.shadowTex = { value: shadeTarget.depthTexture };
uni.shadowMat = { value: new T.Matrix4() };
uni.doShade = { value: 0 };
const distant = new T.WebGLRenderTarget(2048, 2048);
distant.depthTexture = new T.DepthTexture(2048, 2048, T.UnsignedIntType);
const farCam = new T.OrthographicCamera(-580, 580, 580, -580, 1, 3600);
uni.farShade = { value: distant.depthTexture };
uni.farShadowMat = { value: new T.Matrix4() };
let farX = Infinity,
  farS = Infinity,
  farY = 0;
let lastX = Infinity,
  lastS = Infinity,
  lastY = 0,
  lastFlight = false;
function shadow() {
  uni.doShade.value = H < 3400 && quality !== 2 && H >= 0 ? 1 : 0;
  if (!uni.doShade.value) {
    lastX = farX = Infinity;
    return;
  }
  if (
    Math.hypot(X - lastX, S - lastS, H - lastY) > 8 ||
    flight !== lastFlight
  ) {
    lastX = X;
    lastS = S;
    lastY = H;
    lastFlight = flight;
    shadeCam.position.set(-77, H + 184, -44);
    shadeCam.lookAt(0, H, 0);
    shadeCam.updateMatrixWorld();
    let was = sea.visible;
    sea.visible = false;
    scene.overrideMaterial = shadowMat;
    renderer.setRenderTarget(shadeTarget);
    renderer.clear();
    renderer.render(scene, shadeCam);
    if (Math.hypot(farX - X, farS - S, farY - H) > 140) {
      farX = X;
      farS = S;
      farY = H;
      farCam.position.set(-590, H + 1410, -337);
      farCam.lookAt(0, H, 0);
      farCam.updateMatrixWorld();
      renderer.setRenderTarget(distant);
      renderer.clear();
      renderer.render(scene, farCam);
    }
    renderer.setRenderTarget(null);
    scene.overrideMaterial = null;
    sea.visible = was;
  }
  uni.farShadowMat.value
    .multiplyMatrices(farCam.projectionMatrix, farCam.matrixWorldInverse)
    .multiply(new T.Matrix4().makeTranslation(X - farX, 0, farS - S));
  uni.shadowMat.value
    .multiplyMatrices(shadeCam.projectionMatrix, shadeCam.matrixWorldInverse)
    .multiply(new T.Matrix4().makeTranslation(X - lastX, 0, lastS - S));
}
const PEAK = C * 0.125,
  HOLE = 153000,
  FOOT = 1640000;
function peakHeight(radius, a) {
  let q = sat((FOOT - radius) / (FOOT - HOLE));
  let r = q ** 1.7,
    crag =
      0.28 * Math.sin(9 * a + q) +
      0.15 * Math.cos(19 * a - 1.4 * q) +
      0.076 * Math.sin(33 * a + 3 * q) +
      0.065 * Math.cos(71 * a + q * 5) +
      0.037 * Math.cos(129 * a);
  return (
    WALL *
    r *
    (1 +
      crag * (1.02 - q) +
      0.009 * Math.sin(9 * a + 2 * q) * Math.sin(143 * a + q * 18))
  );
}
function peakMesh() {
  let p = [],
    indices = [],
    steps = 720,
    layers = 96;
  for (let i = 0; i <= layers; i++) {
    let r = HOLE + ((FOOT - HOLE) * i) / layers;
    for (let j = 0; j < steps; j++) {
      let a = (j * TAU) / steps,
        x = r * Math.cos(a),
        s = r * Math.sin(a);
      p.push(x, peakHeight(r, a), -s);
      let m = i * steps + j,
        k = i * steps + ((j + 1) % steps);
      if (i < layers) indices.push(m, m + steps, k, k, m + steps, k + steps);
    }
  }
  let geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  geometry.setIndex(indices);
  let mesh = new T.Mesh(
    geometry,
    mat(vert, rockshader, { side: T.DoubleSide }),
  );
  scene.add(mesh);
  return mesh;
}
const crater = peakMesh();

uni.summit = { value: new T.Vector2() };
let rings = [];
// Nested grids use local vertex positions to preserve meter-scale detail.
function ground() {
  uni.summit.value.set(X, PEAK - S);
  crater.position.set(-X, 0, S - PEAK);
  crater.visible = Math.hypot(X, S - PEAK, H) < 28e6;
  if (
    Math.abs(X) > B + 600000 ||
    H > 450000 ||
    H < 0 ||
    Math.hypot(X, S - PEAK) < FOOT - 710000
  ) {
    for (let o of rings) o.mesh.visible = false;
    sea.visible = false;
    return;
  }
  const size = 72,
    side = 2 * size + 1;
  for (let j = 0; j < 16; j++) {
    let step = 2 ** (j - 1),
      cx = Math.round(X / (8 * step)) * 8 * step,
      cs = Math.round(S / (8 * step)) * 8 * step;
    let o = rings[j];
    if (!o) {
      let attr = new T.BufferAttribute(new Float32Array(side * side * 3), 3),
        geo = new T.BufferGeometry();
      geo.setAttribute("position", attr);
      geo.setAttribute(
        "normal",
        new T.BufferAttribute(new Float32Array(side * side * 3), 3),
      );
      let mesh = new T.Mesh(geo, landmat);
      mesh.layers.enable(3);
      mesh.frustumCulled = false;
      scene.add(mesh);
      o = rings[j] = { mesh, attr };
    }
    o.mesh.visible =
      H < 450000 && H < step * 5500 && Math.abs(X) < B + step * size * 1.5;
    if (!o.mesh.visible) continue;
    let px = j ? rings[j - 1].x : 0,
      ps = j ? rings[j - 1].s : 0;
    let cut = !!(j && rings[j - 1].mesh.visible);
    if (
      o.x !== cx ||
      o.s !== cs ||
      o.px !== px ||
      o.ps !== ps ||
      o.cut !== cut
    ) {
      let idx = [],
        k = 0;
      for (let a = -size; a <= size; a++)
        for (let b = -size; b <= size; b++, k++) {
          let x = cx + b * step,
            s = cs + a * step,
            edge =
              (Math.abs(a) === size && b % 2) ||
              (Math.abs(b) === size && a % 2);
          let h = edge
            ? (hill(x - step * (b & 1), s - step * (a & 1)) +
                hill(x + step * (b & 1), s + step * (a & 1))) *
              0.5
            : hill(x, s);
          o.attr.setXYZ(k, b * step, h, -a * step);
          if (a === size || b === size) continue;
          if (
            j &&
            rings[j - 1].mesh.visible &&
            Math.abs(x + step / 2 - px) < (step * size) / 2 &&
            Math.abs(s + step / 2 - ps) < (step * size) / 2
          )
            continue;
          idx.push(k, k + 1, k + side, k + 1, k + side + 1, k + side);
        }
      const normals = o.mesh.geometry.attributes.normal,
        h = o.attr.array;
      for (let v = 0; v < side * side; v++) {
        const col = v % side,
          row = Math.floor(v / side),
          id = 3 * v + 1;
        let a =
          (h[col ? id - 3 : id] - h[col === side - 1 ? id : id + 3]) /
          ((col > 0 && col < side - 1 ? 2 : 1) * step);
        let b =
          (h[row === side - 1 ? id : id + 3 * side] -
            h[row ? id - 3 * side : id]) /
          ((row > 0 && row < side - 1 ? 2 : 1) * step);
        let l = 1 / Math.sqrt(1 + a * a + b * b);
        normals.setXYZ(v, a * l, l, b * l);
      }
      normals.needsUpdate = true;
      o.attr.needsUpdate = true;
      if (!o.mesh.geometry.index)
        o.mesh.geometry.setIndex(
          new T.BufferAttribute(new Uint16Array(size * size * 24), 1),
        );
      let index = o.mesh.geometry.index;
      index.array.set(idx);
      index.needsUpdate = true;
      o.mesh.geometry.setDrawRange(0, idx.length);
      Object.assign(o, { x: cx, s: cs, px, ps, cut });
    }
    o.mesh.position.set(cx - X, 0, S - cs);
  }
  sea.visible = H < 450000 && Math.abs(X) < B + 580000;
  sea.scale.setScalar(1150000);
  sea.position.y = 0;
}
// The seafloor is sampled from the actual terrain grids. Only those grids
// participate in this pass, and the map follows the observer in large steps.
const bottomTarget = new T.WebGLRenderTarget(1024, 1024, {
  depthBuffer: false,
});
const bottomCamera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 20000);
const bottomMaterial = new T.ShaderMaterial({
  side: T.DoubleSide,
  vertexShader: `
 varying float depth;
 void main(){
  vec4 p=modelMatrix*vec4(position,1.);
  depth=-p.y;
  gl_Position=projectionMatrix*viewMatrix*p;
 }`,
  fragmentShader: `
 varying float depth;
 void main(){
  float v=clamp(depth*.5+.5,0.,1.);
  gl_FragColor=vec4(v, clamp(depth/128.,0.,1.),0.,1.);
 }`,
});
bottomCamera.layers.set(3);
bottomCamera.up.set(0, 0, -1);
uni.bathy = { value: bottomTarget.texture };
uni.bathyTransform = { value: new V() };
let bx = Infinity,
  bs = Infinity,
  extent = 0;
function seafloor() {
  if (!sea.visible || H > 12000 || quality === 2) {
    uni.bathyTransform.value.z = 0;
    return;
  }
  let distance = 2 ** Math.ceil(Math.log2(Math.max(512, H * 6)));
  if (extent != distance || Math.hypot(X - bx, S - bs) > distance * 0.21) {
    bx = X;
    bs = S;
    extent = distance;
    bottomCamera.left = bottomCamera.bottom = -extent;
    bottomCamera.right = bottomCamera.top = extent;
    bottomCamera.position.set(0, 10000, 0);
    bottomCamera.lookAt(0, 0, 0);
    bottomCamera.updateProjectionMatrix();
    scene.overrideMaterial = bottomMaterial;
    renderer.setRenderTarget(bottomTarget);
    renderer.clear();
    renderer.render(scene, bottomCamera);
    renderer.setRenderTarget(null);
    scene.overrideMaterial = null;
  }
  uni.bathyTransform.value.set(X - bx, S - bs, 0.5 / extent);
}

// Reflection waves animate every frame. While the view is still, the reflected
// landscape changes slowly, so reuse its texture between foliage updates.
let lastMirror = null;
function mirrorDirty() {
  const frame = [X, S, H, yaw, pitch, cam.fov, flight, uni.light.value];
  if (
    lastMirror &&
    t - lastMirror.time < 0.1 &&
    frame.every((v, i) => lastMirror.view[i] === v)
  )
    return false;
  lastMirror = { time: t, view: frame };
  return true;
}
function render() {
  let aspect = innerWidth / innerHeight;
  cam.aspect = aspect;
  cam.far = 3e7;
  cam.near = Math.max(
    0.07,
    Math.min(50000, (Math.abs(H) - 4000) * 0.02, (H - floorAt(X, S)) * 0.01),
  );
  cam.updateProjectionMatrix();
  cam.position.set(0, H, 0);
  cam.rotation.set(pitch, -yaw, 0, "YXZ");
  cam.updateMatrixWorld();
  let f = Math.tan((cam.fov * PI) / 360);
  uni.rot.value.setFromMatrix4(cam.matrixWorld);
  uni.fov.value.set(f * aspect, f);
  uni.time.value = t;
  uni.theta.value = S / R;
  uni.alt.value = H / R;
  uni.xpos.value = X / R;
  uni.phase.value = phase;
  uni.high.value = H;
  uni.light.value = smooth(-0.23, 0.21, Math.cos((S / R - phase) * 20));
  uni.base.value.set(X % 8192, -(S % 8192));
  uni.eye.value.copy(cam.position);
  for (let [k, d, a, b] of [
    ["offA", L, 18, 37],
    ["offB", M, 19, 31],
    ["offC", N, 25, 2],
  ])
    uni[k].value.set(((X / d) % 256) + a, ((S / d) % 256) + b);
  ground();
  detail();
  shadow();
  seafloor();
  uni.wet.value = sea.visible && H >= 0 && H < 3500 && Math.abs(X) < B ? 1 : 0;
  if (uni.wet.value && mirrorDirty()) {
    mirrorCam.copy(cam);
    mirrorCam.position.y = -H;
    mirrorCam.rotation.x = -pitch;
    mirrorCam.updateMatrixWorld();
    uni.rot.value.setFromMatrix4(mirrorCam.matrixWorld);
    sea.visible = false;
    renderer.setRenderTarget(refl);
    renderer.clear();
    renderer.render(scene, mirrorCam);
    renderer.render(skyScene, spaceCam);
    uni.rot.value.setFromMatrix4(cam.matrixWorld);
    sea.visible = true;
    renderer.setRenderTarget(null);
  }
  renderer.clear();
  renderer.render(scene, cam);
  renderer.render(skyScene, spaceCam);
}
function resize() {
  lastMirror = null;
  renderer.setDrawingBufferSize(
    innerWidth,
    innerHeight,
    Math.min(
      quality === 1 ? Math.max(1.67, devicePixelRatio) : devicePixelRatio,
      Math.sqrt(
        [4100000, 8460000, 1300000][quality] / (innerWidth * innerHeight),
      ),
    ),
  );
  renderer.getDrawingBufferSize(uni.pixels.value);
  refl.setSize(
    Math.floor(uni.pixels.value.x * (quality === 1 ? 0.74 : 0.53)),
    Math.floor(uni.pixels.value.y * (quality === 1 ? 0.74 : 0.53)),
  );
}
window.addEventListener("resize", resize);
const ship = craft(scene);
const plant = nature(scene, hill, rng, uni.relief);
function detail() {
  ship(
    padX - X,
    padH,
    S - padS,
    uni.light.value,
    !flight && Math.hypot(X - padX, S - padS) < 480,
  );
  plant(
    X,
    S,
    flight && (velocity > 550 || H < 0 || Math.hypot(X, S - PEAK) < FOOT)
      ? 1e9
      : H - floorAt(X, S),
    t,
    uni.light.value,
  );
}
const shipIcon =
    '<svg viewBox="0 0 24 24"><path d="M12 2 22 21 12 17 2 21ZM12 17V10"/></svg>',
  walkIcon =
    '<svg viewBox="0 0 24 24"><circle cx="14" cy="4" r="2"/><path d="m5 13 2-4 5-1 4 4h4M12 8 10 14 6 21M10 14l5 2 2 5"/></svg>';
let keys = {},
  stickX = 0,
  stickY = 0,
  zoom = false,
  paused = false,
  elapsed = 0,
  quality = 1,
  auto = true,
  step = 0,
  gearSpeed = 0,
  hide = false;
const speeds = [
    10, 50, 250, 1000, 10000, 100000, 1e6, 1e7, 1e8, 1e9, 5e9, 2e10,
  ],
  format = (n) => n.toLocaleString("en-US", { maximumFractionDigits: 1 }),
  meters = (d) =>
    Math.abs(d) < 1000 ? format(d) + " m" : format(d / 1000) + " km",
  deg = (a) => ((((a * 180) / PI) % 360) + 360) % 360;
let toastAt = -10;
function toast(s) {
  $("toast").textContent = s;
  $("toast").style.opacity = 1;
  toastAt = t;
}
function mode() {
  $("ui").classList.toggle("pilot", flight);
  $("mode").innerHTML =
    (flight ? shipIcon : walkIcon) + (flight ? "우주선 비행" : "도보 탐사");
  $("board").innerHTML =
    (flight ? walkIcon : shipIcon) +
    (flight ? "즉시 착륙" : "우주선 탑승") +
    "<kbd>F</kbd>";
  $("throttle").hidden = !flight;
  $("vertical").hidden = !flight;
  $("tips").innerHTML =
    "<span><kbd>W A S D</kbd> 이동</span>" +
    (flight
      ? "<span><kbd>Space</kbd> 상승</span><span><kbd>C</kbd> 하강</span><span>휠로 속도 조절</span>"
      : '<span><svg viewBox="0 0 24 24"><rect x="5" y="2" width="14" height="20" rx="7"/><path d="M12 6V10"/></svg> 드래그로 시점 이동</span><span><kbd>Shift</kbd> 달리기</span>');
}
let ticks = [];
for (let i = -8; i <= 8; i++) {
  let el = document.createElement("i");
  el.innerHTML = "<b></b>";
  $("tape").appendChild(el);
  ticks.push(el);
}
function place() {
  if (Math.abs(H - 1e9) < 50000 && Math.hypot(X, S) < 50000) return "링의 곡률";
  if (Math.hypot(X, S - 14500) < 1500 && H < 500) return "아치 관측점";
  if (Math.hypot(X, S) < 2000 && H < 10000) return "유리빛 해안";
  if (Math.hypot(X, S - PEAK) < 4e6 && Math.abs(H) < 5e6) return "신의 주먹";
  if (Math.abs(X) > B || H < 0) return "링 외부";
  if (H > R * 0.48 && H < R * 0.72) return "그림자판 궤도";
  if (H > 1e10) return "항성 사이 공간";
  if (B - Math.abs(X) < 5e6) return X > 0 ? "동쪽 테두리" : "서쪽 테두리";
  if (H > 8e4) return "링 상공";
  let h = hill(X, S);
  return h < 0
    ? "내해"
    : h > 460
      ? "설산 지대"
      : h > 170
        ? "고산 지대"
        : "초원 지대";
}
function hud() {
  let a = deg(yaw),
    k = Math.floor(a / 5);
  ticks.forEach((el, i) => {
    let n = (k + i - 8) * 5;
    el.style.left = 50 + (n - a) * 1.42 + "%";
    el.className = n % 15 === 0 ? "major" : "";
    el.firstChild.textContent = n % 15 === 0 ? (n + 360) % 360 : "";
  });
  $("deg").textContent = String(Math.round(a) % 360).padStart(3, "0") + "°";
  $("place").textContent = place();
  $("height").textContent = meters(H);
  $("speed").textContent = meters(velocity) + "/s";
  $("gear").textContent = (auto ? "자동 " : "") + meters(gearSpeed) + "/s";
  if (t - toastAt > 3.5) $("toast").style.opacity = 0;
}
function speed() {
  let h = Math.max(
    0,
    H - floorAt(X, S),
    Math.abs(X) - B,
    H < 0 ? -H : 0,
    Math.hypot(X, S - PEAK) < FOOT
      ? Math.max(0, 1 - Math.hypot(X, S - PEAK) / FOOT) * 2e5
      : 0,
  );
  return auto ? Math.min(1.6e10, 24 + h * 1.7) : speeds[step];
}
function adjust(by) {
  if (auto) {
    let cur = speed();
    step = speeds.reduce(
      (j, n, i) =>
        Math.abs(Math.log(n / cur)) < Math.abs(Math.log(speeds[j] / cur))
          ? i
          : j,
      0,
    );
  }
  auto = false;
  step = clamp(step + by, 0, speeds.length - 1);
}
let padX = 5.05,
  padS = 11.65,
  padH = 7.28;
function land() {
  if (Math.hypot(X, S - PEAK) < FOOT) {
    let a = Math.atan2(S - PEAK, X);
    X = (FOOT + 500) * Math.cos(a);
    S = PEAK + (FOOT + 500) * Math.sin(a);
  }
  flight = false;
  X = clamp(X, -B + 25, B - 25);
  H = floorAt(X, S) + 1.67;
  padX = clamp(X + Math.sin(yaw + 0.43) * 11, -B + 6, B - 6);
  padS = wrap(S + Math.cos(yaw + 0.43) * 11);
  padH = floorAt(padX, padS);
  if (Math.hypot(X, S) < 0.3) {
    padX = 5.05;
    padS = 11.65;
    padH = 7.28;
  }
  if (Math.abs(pitch) > 0.5) pitch = 0.01;
}
function board() {
  auto = true;
  zoom = false;
  if (flight) {
    land();
    toast("착륙 완료 · " + place());
  } else {
    flight = true;
    H += 5.5;
    toast("비행 시작 · 상승 키를 길게 누르면 고도에 따라 가속합니다");
  }
  mode();
  tone();
}
function switchTime() {
  phase = S / R + (Math.cos((S / R - phase) * 20) > 0 ? PI / 20 : 0);
  toast(
    Math.cos((S / R - phase) * 20) > 0
      ? "낮 · 그림자판 사이"
      : "밤 · 그림자판 아래",
  );
}
const spots = [
  ["유리빛 해안", "출발지", 0, 0, 0, 0.055, 0.035],
  ["설산 능선", "산악 비행", -1520, 1600, 890, 2.49, -0.31],
  ["동쪽 테두리", "높이 1,609 km", B - 1.72e6, 0, 6.2e5, 1.04, 0.08],
  ["내해 상공", "고도 1,800 km", -3e7, C * 0.2, 1.8e6, 0.31, -0.38],
  ["그림자판", "항성 관측", 0, 0, R * 0.564, 0, 1.515],
  ["링 전체 조망", "외부 우주", 1.36 * R, 0, -0.96 * R, -PI / 2, 0.87],
  ["유리빛 해안의 밤", "야간 탐사", 0, 0, 0, 0.055, 0.12],
  ["신의 주먹", "충돌구 상공", -310000, PEAK - 810000, 2580000, 0.34, -0.89],
  ["아치 관측점", "수면 위", 0, 14500, 48, 0, 0.155],
  ["링의 곡률", "고도 100만 km", 0, 0, 1e9, 0.055, 0.035],
];
function go(i) {
  let q = spots[i];
  X = q[2];
  S = wrap(q[3]);
  H = q[4];
  yaw = q[5];
  pitch = q[6];
  phase = S / R + (i === 6 ? PI / 20 : i === 4 ? PI / 40 - 0.014 : 0);
  flight = !!H;
  velocity = 0;
  zoom = false;
  auto = true;
  if (!flight) land();
  close();
  mode();
  toast(q[0]);
  tone();
}
const close = () => {
  for (let el of [$("map"), $("help")]) if (el.open) el.close();
  paused = false;
  keys = {};
  stickX = stickY = 0;
};
function menu(name) {
  if (paused) {
    close();
    return;
  }
  if (name === "map") {
    $("longitude").value = deg(S / R).toFixed(8);
    $("lateral").value = (clamp(X, -B + 25, B - 25) / 1000).toFixed(3);
    $("lateral").min = -(B - 25) / 1000;
    $("lateral").max = (B - 25) / 1000;
    drawMap();
  }
  paused = true;
  keys = {};
  $(name).showModal();
}
function drawMap() {
  let a = (+$("longitude").value * PI) / 180;
  let marks =
    '<defs><radialGradient id="flare"><stop stop-color="#ffe3af"/><stop offset=".16" stop-color="#ffb854"/><stop offset=".24" stop-color="#dfa757" stop-opacity=".33"/><stop offset="1" stop-color="#efa34d" stop-opacity="0"/></radialGradient></defs><circle r="40" fill="url(#flare)"/><circle r="6" fill="#fff0cc"/>';
  for (let i = 0; i < 180; i++)
    marks +=
      '<path transform="rotate(' +
      i * 2 +
      ')" d="M0 -135v' +
      (i % 5 === 0 ? -8 : -3) +
      '" stroke="#718898"/>';
  for (let i = 0; i < 20; i++)
    marks +=
      '<g transform="rotate(' +
      (i * 18 + deg(phase)) +
      ')"><path stroke="#87eaed" stroke-width="5" fill="none" d="M-10 -126Q0 -127 10 -126"/><path d="M4 -48h7" stroke="#8398ad" stroke-width="3"/></g>';
  $("orbit").innerHTML =
    '<circle r="126" stroke="#2f5366" stroke-width="5" fill="#0d2432"/><circle r="48" stroke="#284454" fill="none"/>' +
    marks +
    '<text x="-8" y="-152">0°</text><text x="147" y="4">90°</text><text x="-14" y="162">180°</text><text x="-175" y="4">270°</text><g transform="rotate(' +
    deg(S / R) +
    ')"><circle cy="-126" r="5" fill="#ffa94a"/></g><circle cx="' +
    126 * Math.sin(a) +
    '" cy="' +
    -126 * Math.cos(a) +
    '" r="10" stroke="white" stroke-width="1.6" fill="none"/>';
  $("loc").textContent = "현재 경도 " + deg(S / R).toFixed(5) + "°";
}
$("longitude").oninput = drawMap;
$("orbit").onclick = (e) => {
  let p = new DOMPoint(e.clientX, e.clientY).matrixTransform(
    $("orbit").getScreenCTM().inverse(),
  );
  $("longitude").value = deg(Math.atan2(p.x, -p.y)).toFixed(6);
  drawMap();
};
spots.forEach(([n, d], i) => {
  let el = document.createElement("button");
  el.innerHTML =
    "<b>" +
    String(i + 1).padStart(2, "0") +
    "</b>" +
    n +
    "<small>" +
    d +
    '</small><svg viewBox="0 0 16 16"><path d="M6 3L11 8L6 13"/></svg>';
  el.onclick = () => go(i);
  $("spots").appendChild(el);
});
$("warp").onsubmit = (e) => {
  e.preventDefault();
  X = +$("lateral").value * 1000;
  S = wrap((+$("longitude").value * C) / 360);
  H = floorAt(X, S) + 1800;
  phase = S / R;
  flight = true;
  yaw = 0;
  pitch = -0.22;
  auto = true;
  zoom = false;
  close();
  mode();
  tone();
  toast("지표에서 1,800 m 상공에 도착했습니다");
};
for (let el of document.querySelectorAll("dialog")) {
  el.oncancel = (e) => {
    e.preventDefault();
    close();
  };
  el.querySelector(".close").onclick = close;
  el.onclick = (e) => {
    if (e.target === el) {
      let r = el.getBoundingClientRect();
      if (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      )
        close();
    }
  };
}
$("board").onclick = board;
$("mapBtn").onclick = () => menu("map");
$("info").onclick = () => menu("help");
$("night").onclick = () => {
  close();
  switchTime();
};
$("zoom").onclick = () => {
  close();
  zoom = !zoom;
};
$("reset").onclick = () => go(0);
$("full").onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    toast("브라우저에서 전체 화면을 허용해 주세요");
  }
};
$("minus").onclick = () => adjust(-1);
$("plus").onclick = () => adjust(1);
$("gear").onclick = () => (auto = true);
const qualityLabel = () =>
  ($("quality").textContent =
    "화질 · " + ["높음", "최고", "성능 우선"][quality]);
$("quality").onclick = () => {
  quality = (quality + 1) % 3;
  resize();
  qualityLabel();
  render();
};
qualityLabel();
let aud,
  gain,
  engine,
  muted = true;
function audioIcon() {
  $("sound").innerHTML =
    '<svg viewBox="0 0 24 24"><path d="M3 9H7L13 4V20L7 15H3Z"/><path d="' +
    (muted
      ? "M17 10L22 15M17 15L22 10"
      : "M16 9Q19 12 16 15M19 6Q25 12 19 18") +
    '"/></svg>';
  $("sound").title = muted ? "소리 켜기" : "소리 끄기";
  $("sound").setAttribute("aria-label", $("sound").title);
}
audioIcon();
function tone() {
  if (!aud || muted) return;
  let o = aud.createOscillator(),
    g = aud.createGain(),
    now = aud.currentTime;
  o.connect(g);
  g.connect(gain);
  o.frequency.value = 440;
  o.frequency.setValueAtTime(660, now + 0.1);
  g.gain.setValueAtTime(0.12, now);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.7);
  o.start();
  o.stop(now + 0.71);
}
$("sound").onclick = () => {
  if (!aud) {
    aud = new AudioContext();
    gain = aud.createGain();
    gain.gain.value = 0;
    gain.connect(aud.destination);
    for (let freq of [55, 82.41, 110.18, 164.81, 220.3, 277.18, 329.63]) {
      let o = aud.createOscillator(),
        g = aud.createGain(),
        lfo = aud.createOscillator(),
        v = aud.createGain();
      lfo.frequency.value = 0.03 + Math.random() * 0.1;
      v.gain.value = 0.028;
      lfo.connect(v);
      v.connect(g.gain);
      lfo.start();
      o.frequency.value = freq;
      g.gain.value = 0.039;
      o.connect(g);
      g.connect(gain);
      o.start();
    }
    engine = aud.createOscillator();
    engine.frequency.value = 45;
    engine.connect(gain);
    engine.start();
  }
  aud.resume();
  muted = !muted;
  gain.gain.setTargetAtTime(muted ? 0 : 0.13, aud.currentTime, 0.2);
  audioIcon();
  tone();
};
window.addEventListener("keydown", (e) => {
  let k = e.code;
  if (paused) {
    if (k === "Escape") {
      e.preventDefault();
      close();
      return;
    }
    if (k === "KeyM" && e.target.tagName !== "INPUT") close();
    return;
  }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (k === "Space" || k.startsWith("Arrow")) e.preventDefault();
  keys[k] = true;
  if (e.repeat) return;
  if (k === "KeyF") board();
  if (k === "KeyM") menu("map");
  if (k === "Slash") menu("help");
  if (k === "KeyN") switchTime();
  if (k === "KeyZ") zoom = !zoom;
  if (k === "KeyR") go(0);
  if (k === "KeyH" || (hide && k === "Escape")) {
    hide = !hide;
    $("ui").hidden = hide;
  }
  if (k === "Digit0") auto = true;
  if (flight && (k === "Equal" || k === "Minus"))
    adjust(k === "Equal" ? 1 : -1);
});
window.addEventListener("keyup", (e) => {
  keys[e.code] = false;
});
window.addEventListener("blur", () => {
  keys = {};
  stickX = stickY = 0;
  drag = null;
});
let drag = null;
view.onpointerdown = (e) => {
  drag = [e.clientX, e.clientY, e.pointerId];
  view.setPointerCapture(e.pointerId);
};
view.onpointermove = (e) => {
  if (!drag || e.pointerId !== drag[2] || paused) return;
  let z = (cam.fov / 57) * 0.0034;
  yaw += (e.clientX - drag[0]) * z;
  pitch = clamp(pitch - (e.clientY - drag[1]) * z, -1.57079, 1.57079);
  drag = [e.clientX, e.clientY, e.pointerId];
};
view.onlostpointercapture = () => (drag = null);
view.onwheel = (e) => {
  e.preventDefault();
  if (paused) return;
  if (flight) {
    if (e.timeStamp - elapsed > 125) {
      adjust(e.deltaY < 0 ? 1 : -1);
      elapsed = e.timeStamp;
    }
  } else zoom = e.deltaY < 0;
};
$("stick").onpointerdown = (e) => {
  $("stick").setPointerCapture(e.pointerId);
  joystick(e);
};
function joystick(e) {
  if (!$("stick").hasPointerCapture(e.pointerId)) return;
  let r = $("stick").getBoundingClientRect();
  stickX = clamp((e.clientX - r.left - 47) / 33, -1, 1);
  stickY = clamp((r.top + 47 - e.clientY) / 33, -1, 1);
  $("knob").style.transform =
    "translate(" + stickX * 30 + "px," + -stickY * 30 + "px)";
}
$("stick").onpointermove = joystick;
$("stick").onlostpointercapture = () => {
  stickX = stickY = 0;
  $("knob").style.transform = "none";
};
for (let [id, k] of [
  ["up", "Space"],
  ["down", "KeyC"],
]) {
  $(id).onpointerdown = (e) => {
    $(id).setPointerCapture(e.pointerId);
    keys[k] = true;
  };
  $(id).onlostpointercapture = () => (keys[k] = false);
}
// S measures distance along the ring at the reference radius. X measures distance across.
function move(dt) {
  const held = (k) => (keys[k] ? 1 : 0);
  let look = dt * 1.23 * (zoom ? 0.2 : 1);
  yaw = wrap(yaw + (held("ArrowRight") - held("ArrowLeft")) * look, TAU);
  pitch = clamp(
    pitch + (held("ArrowUp") - held("ArrowDown")) * look,
    -1.57079,
    1.57079,
  );
  let forward = held("KeyW") - held("KeyS") + stickY,
    right = held("KeyD") - held("KeyA") + stickX,
    up = flight ? held("Space") - held("KeyC") : 0;
  let boost = held("ShiftLeft") || held("ShiftRight");
  let sp = flight ? speed() * (boost ? 5 : 1) : boost ? 7.5 : 2.35;
  gearSpeed = speed();
  let f = forward * (flight ? Math.cos(pitch) : 1);
  let dx = f * Math.sin(yaw) + right * Math.cos(yaw),
    ds = f * Math.cos(yaw) - right * Math.sin(yaw),
    dh = up + (flight ? forward * Math.sin(pitch) : 0);
  let mag = Math.hypot(dx, ds, dh);
  velocity = sp * Math.min(1, mag);
  let d = (dt * sp) / Math.max(1, mag);
  let x = X + d * dx,
    h = H + d * dh;
  if (!flight && Math.hypot(x - padX, S + d * ds - padS) < 1.55) {
    x = X;
    ds = 0;
    velocity = 0;
  }
  if (!flight) x = clamp(x, -B + 0.4, B - 0.4);
  if (flight && Math.abs(X) <= B && Math.abs(x) > B && H < WALL)
    x = Math.sign(x) * (B - 1);
  if (Math.abs(X) > B && Math.abs(x) <= B && H < WALL && H >= 0)
    x = Math.sign(X) * (B + 1);
  if (!flight && Math.hypot(x, S + ds * d - PEAK) < FOOT + 1) {
    x = X;
    ds = 0;
  }
  X = clamp(x, -R * 8, R * 8);
  S = wrap(S + (ds * d * R) / Math.max(0.005 * R, R - H));
  if (!flight) H = floorAt(X, S) + 1.67;
  else {
    if (Math.abs(X) <= B && Math.hypot(X, S - PEAK) >= HOLE) {
      if (H < 0) h = Math.min(h, -4);
      else if (Math.hypot(X, S - PEAK) < FOOT && H < floorAt(X, S) - 65000)
        h = Math.min(h, floorAt(X, S) - 2);
      else h = Math.max(h, floorAt(X, S) + 3);
    }
    H = clamp(h, -R * 7, R * 0.9999);
    if (Math.hypot(X, R - H) < 0.0048 * R)
      H = R - Math.sqrt((0.0048 * R) ** 2 - X * X);
  }
  if (engine)
    engine.frequency.setTargetAtTime(
      flight ? 49 + Math.min(55, Math.log10(velocity + 1) * 5) : 29,
      aud.currentTime,
      0.2,
    );
  let targetFov = zoom
    ? 13
    : Math.hypot(X, S) > R && innerWidth < innerHeight
      ? Math.min(102, (57 * innerHeight) / innerWidth)
      : 57;
  cam.fov = mix(cam.fov, targetFov, 1 - Math.exp(-dt * 11));
}
let prev = performance.now(),
  nextHUD = 0;
mode();
hud();
function frame(now) {
  let dt = clamp((now - prev) * 0.001, 0.001, 0.095);
  prev = now;
  if (!paused) {
    t += dt;
    phase += (dt * TAU) / (20 * 30 * 3600);
    move(dt);
    render();
    if (now > nextHUD) {
      hud();
      nextHUD = now + 65;
    }
  }
  requestAnimationFrame(frame);
}
resize();
requestAnimationFrame(frame);
