import * as T from "three";
export function craft(scene) {
  const group = new T.Group();
  scene.add(group);
  const palette = [
    0xedece1, 0x243043, 0xff5c18, 0x0b2036, 0x8c9aa3, 0x0f161f, 0x64ffff,
    0xffae36,
  ];
  const materials = palette.map((c, i) =>
    i > 5
      ? new T.MeshBasicMaterial({ color: c })
      : new T.MeshStandardMaterial({
          color: c,
          roughness: i === 3 ? 0.14 : 0.46,
          metalness: i === 3 ? 0.48 : 0.19,
          flatShading: true,
          side: T.DoubleSide,
        }),
  );
  const env = document.createElement("canvas");
  env.width = 1024;
  env.height = 512;
  const envctx = env.getContext("2d"),
    gradient = envctx.createLinearGradient(0, 0, 0, 512);
  for (let [k, v] of [
    [0, "#051023"],
    [0.28, "#306695"],
    [0.42, "#c0fbff"],
    [0.48, "#5493be"],
    [0.49, "#0c1526"],
    [0.75, "#634421"],
    [1, "#161016"],
  ])
    gradient.addColorStop(k, v);
  envctx.fillStyle = gradient;
  envctx.fillRect(0, 0, 1024, 512);
  envctx.fillStyle = "white";
  envctx.fillRect(80, 130, 180, 52);
  envctx.fillRect(630, 150, 110, 60);
  let envtex = new T.CanvasTexture(env);
  envtex.mapping = T.EquirectangularReflectionMapping;
  envtex.colorSpace = T.SRGBColorSpace;
  scene.environment = envtex;
  scene.environmentIntensity = 0.5;
  materials[3].color.set(0x246283);
  materials[3].metalness = 0.76;
  materials[3].envMapIntensity = 1.65;
  const add = (g, i, x = 0, y = 0, z = 0) => {
    let m = new T.Mesh(g, materials[i]);
    group.add(m);
    m.position.set(x, y, z);
    return m;
  };
  function box(i, x, y, z, w, h, d, angle = 0) {
    let o = add(new T.BoxGeometry(w, h, d), i, x, y, z);
    o.rotation.z = angle;
    return o;
  }
  function shell(rows, mats) {
    let rings = rows.map(([x, y, w, h]) =>
      [
        [-0.58, 1],
        [0.58, 1],
        [1, 0.4],
        [1, -0.47],
        [0.62, -1],
        [-0.62, -1],
        [-1, -0.47],
        [-1, 0.4],
      ].map(([u, v]) => [x, y + v * h, w * u]),
    );
    for (let k = 1; k < rings.length; k++) {
      let buf = [],
        a = rings[k - 1],
        b = rings[k];
      for (let i = 0; i < 8; i++) {
        let j = (i + 1) % 8;
        buf.push(...a[i], ...a[j], ...b[i], ...b[i], ...a[j], ...b[j]);
      }
      let geo = new T.BufferGeometry();
      geo.setAttribute("position", new T.Float32BufferAttribute(buf, 3));
      geo.computeVertexNormals();
      add(geo, mats[k - 1]);
    }
  }
  shell(
    [
      [-3.35, 1.14, 0.01, 0.02],
      [-3.1, 1.17, 0.39, 0.125],
      [-2.46, 1.18, 0.68, 0.29],
      [-2.28, 1.18, 0.72, 0.32],
      [-0.35, 1.21, 1.08, 0.56],
      [0.48, 1.27, 1.1, 0.65],
      [1.99, 1.33, 0.83, 0.51],
      [2.08, 1.33, 0.82, 0.48],
      [2.12, 1.33, 0.01, 0.01],
    ],
    [1, 0, 2, 0, 0, 0, 1, 5],
  );
  shell(
    [
      [-2.49, 1.38, 0.28, 0.05],
      [-2.29, 1.435, 0.49, 0.08],
      [-0.95, 1.765, 0.67, 0.38],
      [-0.79, 1.78, 0.66, 0.39],
      [-0.12, 1.82, 0.59, 0.36],
      [0.24, 1.8, 0.66, 0.31],
      [1.5, 1.74, 0.53, 0.06],
    ],
    [1, 3, 1, 3, 0, 0],
  );
  box(3, -1.08, 0.79, 0, 3, 0.245, 1.16, -0.058);
  for (let s of [-1, 1]) {
    let wing = new T.Shape();
    wing.moveTo(-1.86, 0.59);
    wing.lineTo(0.96, 3.19);
    wing.lineTo(1.94, 3.3);
    wing.lineTo(1.62, 1.17);
    wing.lineTo(0.59, 0.5);
    wing.closePath();
    let g = new T.ExtrudeGeometry(wing, {
      depth: 0.09,
      bevelSize: 0.025,
      bevelThickness: 0.022,
      bevelSegments: 1,
    });
    let a = add(g, 0, 0, 1.23, 0);
    a.rotation.x = (s * Math.PI) / 2;
    box(2, 1.42, 1.27, s * 3.21, 1.13, 0.15, 0.22);
    box(6, 0.95, 1.26, s * 3.325, 0.18, 0.085, 0.045);
    let fins = new T.Shape();
    fins.moveTo(0.37, 1.48);
    fins.lineTo(1.97, 2.75);
    fins.lineTo(2.4, 2.75);
    fins.lineTo(2.12, 1.48);
    fins.closePath();
    let f = add(
      new T.ExtrudeGeometry(fins, { depth: 0.105, bevelEnabled: false }),
      2,
      0,
      0,
      s * 0.77,
    );
    f.rotation.x = s * 0.27;
    box(1, 2.17, 2.63, s * 1.48 + 0.055, 0.48, 0.105, 0.136);
    for (let [x, r, q, len, i] of [
      [0.88, 0.36, 0.315, 2.46, 1],
      [0.96, 0.385, 0.37, 1.72, 0],
      [1.68, 0.4, 0.41, 0.41, 2],
      [2.04, 0.34, 0.34, 0.28, 5],
      [2.19, 0.306, 0.3, 0.16, 4],
      [2.28, 0.27, 0.27, 0.06, 6],
      [-0.3, 0.36, 0.32, 0.28, 2],
      [-0.455, 0.25, 0.25, 0.07, 5],
      [-0.5, 0.17, 0.17, 0.02, 6],
    ]) {
      let e = add(new T.CylinderGeometry(q, r, len, 12), i, x, 1.28, s * 1.82);
      e.rotation.z = -Math.PI / 2;
    }
    for (let i = 0; i < 6; i++)
      box(1, 0.4 + 0.13 * i, 1.51, 2.09 * s, 0.074, 0.1, 0.11).rotation.x =
        s * 0.72;
    box(1, -1.88, 1.2, 0.815 * s, 0.89, 0.16, 0.05).rotation.y = -0.18 * s;
    box(6, -2.05, 1.215, 0.806 * s, 0.39, 0.045, 0.055).rotation.y = -0.18 * s;
    box(2, -0.51, 1.16, 1.09 * s, 0.54, 0.22, 0.066);
    for (let x of [-1.94, 1.13]) {
      let z = (x < 0 ? 0.42 : 1.26) * s;
      box(5, x, 0.51, z, 0.105, 1.05, 0.115, x < 0 ? 0.32 : -0.32);
      box(4, x, 0.305, z, 0.155, 0.38, 0.165, x < 0 ? 0.32 : -0.32);
      box(1, x + Math.sign(x) * 0.15, 0.081, z, 0.64, 0.16, 0.32);
      box(2, x + Math.sign(x) * 0.15, 0.17, z, 0.36, 0.04, 0.31);
    }
  }
  let light = new T.DirectionalLight(0xffedce, 3.1);
  light.position.set(-5, 6, 2);
  let ambient = new T.HemisphereLight(0xcaeaff, 0xb4afa6, 1.85);
  scene.add(light, ambient);
  let glow = document.createElement("canvas");
  glow.width = glow.height = 128;
  let ctx = glow.getContext("2d"),
    gr = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, "rgba(0,0,0,.92)");
  gr.addColorStop(0.6, "rgba(0,0,0,.69)");
  gr.addColorStop(1, "transparent");
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, 128, 128);
  let sh = new T.Mesh(
    new T.PlaneGeometry(7.3, 5.2),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(glow),
      transparent: true,
      depthWrite: false,
    }),
  );
  sh.rotation.x = -Math.PI / 2;
  sh.position.set(0.36, 0.062, -0.35);
  group.add(sh);
  group.rotation.y = 0.235;
  return (x, y, z, sun, show) => {
    group.visible = show;
    group.position.set(x, y, z);
    light.intensity = 3.1 * sun;
    ambient.intensity = 0.22 + 1.36 * sun;
    scene.environmentIntensity = 0.12 + 0.48 * sun;
  };
}
