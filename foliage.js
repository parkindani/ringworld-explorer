import * as T from "three";

// A small, repeatable atlas of branch sprays and conifers. The alpha channel
// masks individual needles and leaves, including in the depth pass.
function canopyAtlas(rng) {
  const rand = rng(774452),
    canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1024;
  const g = canvas.getContext("2d");
  function line(x, y, a, b, w, l) {
    g.strokeStyle = "rgb(" + l + " " + l + " " + l + ")";
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(a, b);
    g.stroke();
  }
  for (let k = 0; k < 2; k++) {
    g.save();
    g.translate(k * 512, 0);
    line(260, 490, 252, 66, 4, 80);
    for (let i = 0; i < 13; i++) {
      let sign = i % 2 ? 1 : -1,
        yy = 440 - 27 * i,
        dx = sign * (92 + rand() * 126) * (1 - i * 0.035);
      let dy = -77 - rand() * 90;
      line(256, yy, 256 + dx, yy + dy, 2, 98);
      for (let j = 1; j <= 16; j++) {
        let x = 256 + (dx * j) / 16,
          y = yy + (dy * j) / 16;
        let size = 14 + rand() * 25,
          ang = rand() * 1.5 + sign * 1.14;
        let lum = Math.floor(134 + rand() * 121);
        g.save();
        g.translate(x, y);
        g.rotate(ang);
        g.fillStyle = "rgb(" + lum + " " + lum + " " + lum + ")";
        g.beginPath();
        g.moveTo(0, 0);
        g.bezierCurveTo(
          -size * 0.53,
          -0.6 * size,
          -size * 0.1,
          -size,
          0,
          -size * 1.34,
        );
        g.quadraticCurveTo(size * 0.48, -size * 0.53, 0, 0);
        g.fill();
        line(0, 0, 0, -size, 1.8, 110);
        g.restore();
      }
    }
    g.restore();
  }
  for (let k = 0; k < 4; k++) {
    g.save();
    g.translate(k * 256, 512);
    let c = 126 + rand() * 6;
    line(128, 510, c, 15, 5, 115);
    for (let i = 0; i < 160; i++) {
      let s = i % 2 ? -1 : 1,
        y = 443 - i * 2.65,
        r = s * (0.52 + rand() * 0.5) * Math.pow(y / 443, 0.65) * (88 + 6 * k);
      let h = (rand() - 0.47) * 48 + 14,
        brightness = 67 + rand() * 62 + (-s + 1) * 17;
      line(128, y, 128 + r, y + h, 2, 92);
      for (let j = 0; j < 46; j++) {
        let q = rand(),
          x = 128 + r * q,
          py = y + h * q + Math.sin(q * Math.PI) * 8;
        let b = Math.floor(brightness + 60 * rand() + 20 * q),
          len = (0.36 + rand() * 0.65) * (32 - 16 * q);
        line(
          x,
          py,
          x + len * s * (0.4 + rand() * 0.35),
          py - len * (rand() * 1.28 - 0.43),
          rand() * 3 + 0.6,
          b,
        );
      }
    }
    g.restore();
  }
  let map = new T.CanvasTexture(canvas);
  map.anisotropy = 4;
  return map;
}

export function leaves(rng) {
  const material = new T.ShaderMaterial({
    uniforms: {
      atlas: { value: canopyAtlas(rng) },
      time: { value: 0 },
      light: { value: 1 },
    },
    vertexColors: true,
    side: T.DoubleSide,
    vertexShader: `
   #include <common>
   #include <logdepthbuf_pars_vertex>
   varying vec3 tint;varying vec2 vUv;
   uniform float time;
   void main(){
    tint=color;vUv=uv;
    vec3 p=(modelMatrix*vec4(position,1.)).xyz;
    float strength=uv.y<.5?.052:.025;
    p.x+=strength*fract(uv.y*2.)*sin(time*1.72+p.y*1.7+p.z*.8+p.x);
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    #include <logdepthbuf_vertex>
   }`,
    fragmentShader: `
   #include <logdepthbuf_pars_fragment>
   varying vec3 tint;varying vec2 vUv;
   uniform float light;uniform sampler2D atlas;
   void main(){
    vec4 sampleColor=texture2D(atlas,vUv);
    if(sampleColor.a<.32)discard;
    #include <logdepthbuf_fragment>
    vec3 c=tint*(.37+.85*sampleColor.r/max(.4,sampleColor.a));
    gl_FragColor=vec4(mix(c*vec3(.15,.25,.41)+vec3(.009,.022,.042),c,light),1.);
   }`,
  });
  material.allowOverride = false;
  return material;
}

export function sprays(rnd, mat) {
  const p = [],
    c = [],
    uv = [],
    indices = [];
  function quad(x, y, z, w, h, a, tilt, k, clr, fade) {
    let start = p.length / 3,
      dx = w * Math.cos(a) * 0.5,
      dz = w * Math.sin(a) * 0.5;
    let sx = -Math.sin(a) * tilt,
      sz = Math.cos(a) * tilt;
    p.push(
      x - dx,
      y,
      z - dz,
      x + dx,
      y,
      z + dz,
      x + dx + sx,
      y + h,
      z + dz + sz,
      x - dx + sx,
      y + h,
      z - dz + sz,
    );
    let dark = clr.map((t) => t * fade);
    c.push(...dark, ...dark, ...clr, ...clr);
    let width = k < 2 ? 0.5 : 0.25,
      u = k < 2 ? k * 0.5 : (k - 2) * 0.25,
      v = k < 2 ? 0.5 : 0;
    uv.push(u, v, u + width, v, u + width, v + 0.499, u, v + 0.499);
    indices.push(start, start + 1, start + 2, start + 2, start + 3, start);
  }
  return {
    pine(x, y, z, h) {
      const a = rnd() * 6.283,
        k = 2 + Math.floor(rnd() * 4),
        b = 0.65 + rnd() * 0.7,
        l = rnd(),
        w = h * (0.34 + rnd() * 0.26);
      for (let j = 0; j < 3; j++)
        quad(
          x,
          y - h * 0.13,
          z,
          w,
          h * 1.17,
          a + j * 1.047,
          0,
          k,
          [
            (0.065 + l * 0.12) * b,
            (0.21 + l * 0.1) * b,
            (0.18 - l * 0.035) * b,
          ],
          0.39,
        );
    },
    cluster(x, y, z, h, close) {
      let count = close ? 240 : 22;
      for (let i = 0; i < count; i++) {
        let a = rnd() * 6.283,
          d = Math.sqrt(rnd()),
          r = h * d * 0.23,
          b = rnd(),
          s = h * (0.05 + 0.074 * rnd()) * (close ? 1 : 1.75);
        let gain =
          (0.61 + 0.48 * b + 0.18 * Math.sin(a - 1.55)) * (0.74 + 0.32 * rnd());
        let warm = rnd();
        quad(
          x + r * Math.cos(a),
          y + h * (b * 0.095 - d * d * 0.043),
          z + r * Math.sin(a),
          s,
          s * (rnd() * 0.98 + 0.3),
          rnd() * 6.28,
          s * (rnd() - 0.5) * 1.3,
          Math.floor(rnd() * 2),
          [
            1.27 * gain,
            (0.24 + 0.49 * warm) * gain,
            (0.038 + 0.095 * warm) * gain,
          ],
          0.57,
        );
      }
    },
    mesh() {
      if (!indices.length) return;
      let geo = new T.BufferGeometry();
      geo.setAttribute("position", new T.Float32BufferAttribute(p, 3));
      geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      geo.setAttribute("color", new T.Float32BufferAttribute(c, 3));
      geo.setIndex(indices);
      return new T.Mesh(geo, mat);
    },
  };
}
