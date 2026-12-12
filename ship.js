import * as T from "three";
export function craft(scene) {
  const group = new T.Group();
  scene.add(group);
  const palette = [
    0xe2e6e8, 0x243043, 0xff5c18, 0x0b2036, 0x8c9aa3, 0x0f161f, 0x64ffff,
    0xffae36,
  ];
  const materials = palette.map((c, i) =>
    i > 5
      ? new T.MeshBasicMaterial({ color: c })
      : new T.MeshStandardMaterial({
          color: c,
          roughness: i === 3 ? 0.095 : 0.298,
          metalness: i === 3 ? 0.48 : 0.28,
          flatShading: false,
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
    [0.17, "#0a2548"],
    [0.32, "#68abde"],
    [0.345, "#acdffe"],
    [0.37, "#2d6aa9"],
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
  materials[3].color.set(0x17567c);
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
  // Rounded superellipse sections with shared normals, including across
  // paint boundaries. Build a separate material group for every hull band.
  function shell(rows, mats) {
    let pos = [],
      indices = [],
      g = new T.BufferGeometry();
    const samples = 48,
      curve = (v) => Math.sign(v) * Math.pow(Math.abs(v), 0.73);
    rows.forEach(([x, y, w, h], k) => {
      for (let j = 0; j < samples; j++) {
        let angle = (2 * Math.PI * j) / samples,
          u = curve(Math.sin(angle)),
          v = curve(Math.cos(angle));
        pos.push(x, y + v * h, w * u);
        if (!k) continue;
        let a = (k - 1) * samples + j,
          b = (k - 1) * samples + ((j + 1) % samples);
        indices.push(a, b, a + samples, a + samples, b, b + samples);
      }
      if (k) g.addGroup((k - 1) * samples * 6, samples * 6, mats[k - 1]);
    });
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    const mesh = new T.Mesh(g, materials);
    group.add(mesh);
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
      [-0.87, 1.78, 0.66, 0.39],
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
      new T.ExtrudeGeometry(fins, {
        depth: 0.105,
        bevelEnabled: true,
        bevelSegments: 3,
        bevelSize: 0.012,
        bevelThickness: 0.012,
      }),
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
      let e = add(new T.CylinderGeometry(q, r, len, 48), i, x, 1.28, s * 1.82);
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
  // Surface markings, insulation gaps, and reflected highlights.
  for (const i of [0, 1, 2, 4, 5]) {
    materials[i].onBeforeCompile = (shader) => {
      shader.vertexShader =
        "varying vec3 localPos;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nlocalPos=position;",
        );
      shader.fragmentShader =
        "varying vec3 localPos;\n" +
        shader.fragmentShader.replace(
          "#include <color_fragment>",
          `
      #include <color_fragment>
      vec2 coord=vec2(localPos.x*1.24+localPos.y*.117,localPos.y*2.1+localPos.z*.72);
      vec2 border=abs(fract(coord+.37)-.5);
      vec2 aa=max(fwidth(coord),vec2(.0001));
      vec2 lines=1.-smoothstep(vec2(0.),aa+vec2(.006,.009),border);
      float line=max(lines.x*min(1.,.018/aa.x),lines.y*min(1.,.019/aa.y));
      diffuseColor.rgb*=1.-line*.52;
      diffuseColor.rgb*=.93+.062*sin(120.*floor(coord.x-.13)+28.*floor(coord.y-.13));
      `,
        );
    };
  }
  const halo = document.createElement("canvas");
  halo.width = halo.height = 128;
  let hg = halo.getContext("2d"),
    hgFill = hg.createRadialGradient(64, 64, 0, 64, 64, 64);
  hgFill.addColorStop(0, "#eaffff");
  hgFill.addColorStop(0.24, "#65feff95");
  hgFill.addColorStop(0.56, "#00bff82e");
  hgFill.addColorStop(1, "#00b7ff00");
  hg.fillStyle = hgFill;
  hg.fillRect(0, 0, 128, 128);
  const haloMat = new T.SpriteMaterial({
    map: new T.CanvasTexture(halo),
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    opacity: 0.74,
  });
  const beacon = (x, y, z, size) => {
    let o = new T.Sprite(haloMat);
    o.scale.set(size, size, 1);
    o.position.set(x, y, z);
    group.add(o);
  };
  function rod(i, a, b, r) {
    let v = new T.Vector3(...b).sub(new T.Vector3(...a)),
      o = add(new T.CylinderGeometry(r, r, v.length(), 12), i);
    o.position.copy(new T.Vector3(...a)).addScaledVector(v, 0.5);
    o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize());
  }
  for (let s of [-1, 1]) {
    const hub = s * 1.82;
    for (let [x, r, tube, material] of [
      [-0.529, 0.238, 0.03, 4],
      [-0.55, 0.179, 0.013, 6],
      [-0.48, 0.29, 0.019, 1],
      [-0.21, 0.366, 0.018, 1],
      [0.11, 0.377, 0.019, 4],
      [1.45, 0.392, 0.025, 1],
      [1.91, 0.377, 0.019, 4],
      [2.34, 0.24, 0.016, 6],
    ]) {
      let trim = add(
        new T.TorusGeometry(r, tube, 8, 48),
        material,
        x,
        1.28,
        hub,
      );
      trim.rotation.y = Math.PI * 0.5;
    }
    for (let j = 0; j < 18; j++) {
      let a = (j * Math.PI) / 9;
      let vane = box(
        4,
        -0.528,
        1.28 + 0.123 * Math.cos(a),
        hub + 0.123 * Math.sin(a),
        0.022,
        0.09,
        0.014,
      );
      vane.rotation.x = a;
    }
    let plug = add(new T.SphereGeometry(0.084, 24, 12), 1, -0.546, 1.28, hub);
    plug.scale.x = 0.6;
    beacon(-0.644, 1.28, hub, 0.83);
    beacon(2.41, 1.28, hub, 1.18);
    beacon(0.97, 1.26, s * 3.365, 0.36);
    box(1, 1.42, 1.369, s * 3.16, 0.75, 0.022, 0.22);
    box(4, 1.42, 1.392, s * 3.16, 0.61, 0.022, 0.19);
    for (let j = 0; j < 3; j++)
      box(
        5,
        -1.43 - j * 0.1,
        1.177,
        s * (0.903 - j * 0.019),
        0.044,
        0.124,
        0.032,
        -0.31,
      );
    rod(4, [-2.26, 1.48, s * 0.489], [-0.97, 1.94, s * 0.626], 0.016);
    rod(1, [-0.97, 1.94, s * 0.626], [-0.13, 1.965, s * 0.57], 0.024);
    rod(4, [-0.35, 1.22, s * 1.1], [0.66, 1.24, s * 1.114], 0.038);
    rod(2, [-2.39, 1.22, s * 0.71], [-0.39, 1.25, s * 1.09], 0.021);
    rod(1, [-1.92, 0.99, s * 0.42], [-1.39, 0.61, s * 0.42], 0.068);
    rod(4, [-1.4, 0.61, s * 0.42], [-1.82, 0.25, s * 0.42], 0.039);
    rod(4, [1.1, 0.29, s * 1.26], [0.54, 1.07, s * 1.28], 0.066);
    for (let x of [-1.94, 1.13]) {
      let z = (x < 0 ? 0.42 : 1.26) * s;
      add(
        new T.CylinderGeometry(0.145, 0.125, 0.23, 24),
        1,
        x,
        0.71,
        z,
      ).rotation.z = x < 0 ? 0.32 : -0.32;
      add(
        new T.CylinderGeometry(0.094, 0.094, 0.28, 24),
        4,
        x,
        0.446,
        z,
      ).rotation.z = x < 0 ? 0.32 : -0.32;
      let joint = add(
        new T.CylinderGeometry(0.077, 0.077, 0.204, 24),
        2,
        x,
        0.33,
        z,
      );
      joint.rotation.x = Math.PI * 0.5;
      box(5, x + Math.sign(x) * 0.15, 0.052, z, 0.69, 0.06, 0.35);
    }
    let plate = document.createElement("canvas");
    plate.width = 512;
    plate.height = 512;
    let g = plate.getContext("2d");
    g.fillStyle = "#f9f7ed";
    g.fillRect(0, 32, 512, 50);
    g.fillRect(0, 102, 512, 14);
    g.font = "900 italic 208px Arial";
    g.fillText("07", 149, 345);
    g.fillStyle = "#182335";
    g.fillRect(16, 385, 462, 84);
    g.fillStyle = "#f9faff";
    g.font = "bold 50px Arial";
    g.fillText("R W   /   S C O U T", 42, 445);
    let paint = new T.CanvasTexture(plate);
    paint.colorSpace = T.SRGBColorSpace;
    paint.anisotropy = 8;
    let decal = new T.Mesh(
      new T.PlaneGeometry(0.49, 0.49),
      new T.MeshStandardMaterial({
        map: paint,
        transparent: true,
        depthWrite: false,
        roughness: 0.4,
      }),
    );
    decal.position.set(2.05, 2.34 - s * 0.015, s * 1.496 + 0.056);
    decal.rotation.x = s * 0.27;
    if (s < 0) decal.rotateY(Math.PI);
    group.add(decal);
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
    light.intensity = 2.8 * sun;
    ambient.intensity = 0.22 + 1.36 * sun;
    scene.environmentIntensity = 0.12 + 0.64 * sun;
  };
}
