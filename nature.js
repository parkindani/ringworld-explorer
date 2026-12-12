import { leaves, sprays } from "./foliage.js";
import * as T from "three";
const V = T.Vector3,
  TAU = Math.PI * 2,
  sin = Math.sin,
  cos = Math.cos;
const unit = new T.IcosahedronGeometry(1, 0).attributes.position,
  unit2 = new T.IcosahedronGeometry(1, 1).attributes.position;
const mat = new T.ShaderMaterial({
  vertexColors: true,
  side: T.DoubleSide,
  uniforms: { time: { value: 0 }, light: { value: 1 } },
  vertexShader: `
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec3 tint;varying vec3 local;uniform float time;
void main(){tint=color;
local=position; vec3 p=(modelMatrix*vec4(position,1.)).xyz;
if(color.r>1.8){float tip=step(3.,color.r);tint.r-=2.+tip;p.x+=(.29+.71*tip)*(.051*sin(time*1.8+p.x+p.z*.4)+.011*sin(time*3.6+p.z*3.));}
gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
#include <logdepthbuf_vertex>
}`,
  fragmentShader: `
varying vec3 tint;varying vec3 local;uniform sampler2D relief;uniform float light;
#include <logdepthbuf_pars_fragment>
void main(){
#include <logdepthbuf_fragment>
vec3 base=tint;
if(tint.b>1.8){
 base.b-=2.;
 vec2 st=vec2(local.x+local.z*.67,local.y)*vec2(.47,.09);
 float grain=texture2D(relief,st).a;
 vec4 ridges=texture2D(relief,st*vec2(2.6,.83)+grain*.027);
 base*=.35+.61*grain+.91*ridges.r;
 base+=vec3(.13,.088,.051)*max(0.,ridges.g-.57);
}
gl_FragColor=vec4(mix(base*vec3(.17,.29,.46)+vec3(.008,.018,.04),base,light),1.);}`,
});
export function nature(scene, hill, rng, relief) {
  mat.uniforms.relief = relief;
  let tiles = new Map();
  const leafMat = leaves(rng);
  function generate(X, S, kind, size) {
    let rnd = rng(
        Math.imul(Math.round(X / size), 17921) ^
          Math.imul(Math.round(S / size), 477781) ^
          (kind * 3211),
      ),
      p = [],
      c = [];
    const foliage = sprays(rnd, leafMat);
    const color = (col, f = 1) => [
      ((col >> 16) * f) / 255,
      (((col >> 8) & 255) * f) / 255,
      ((col & 255) * f) / 255,
    ];
    function tri(a, b, d, col) {
      p.push(...a, ...b, ...d);
      c.push(...col, ...col, ...col);
    }
    function rock(x, y, z, w, h, depth, col, rough = 0.2, detail = false) {
      let v = detail ? unit2 : unit,
        skew = (rnd() - 0.5) * 0.66;
      function point(i) {
        let a = v.getX(i),
          b = v.getY(i),
          d = v.getZ(i),
          r = 1 + rough * sin(a * 14 + b * 33 + d * 36 + x);
        return [x + (a + b * skew) * w * r, y + b * h * r, z + d * depth * r];
      }
      for (let i = 0; i < v.count; i += 3) {
        let a = point(i),
          b = point(i + 1),
          d = point(i + 2);
        let l = Math.min(
          1.15,
          0.64 +
            0.39 * (v.getY(i) - v.getX(i) * 0.58 - v.getZ(i) * 0.3) +
            0.13 * rnd(),
        );
        tri(a, b, d, color(col, l));
      }
    }
    function limb(a, b, r, w, col, segs = 5) {
      let u = new V(...b).sub(new V(...a)).normalize(),
        perp = new V(0, 0, 1).cross(u).normalize(),
        v = u.cross(perp);
      let pt = (o, r, i) =>
        o.map(
          (e, j) =>
            e +
            r *
              (cos((i * TAU) / segs) * perp.getComponent(j) +
                sin((i * TAU) / segs) * v.getComponent(j)),
        );
      for (let i = 0; i < segs; i++) {
        let m = pt(a, r, i),
          n = pt(a, r, i + 1),
          q = pt(b, w, i),
          t = pt(b, w, i + 1),
          l = color(col, 0.6 + 0.32 * cos((i * TAU) / segs) + 0.13 * rnd());
        tri(m, n, q, l);
        if (w) tri(n, t, q, l);
      }
    }
    function branch(path, r0, r1, base) {
      const n = kind ? 6 : 14,
        segments = kind ? 4 : 13;
      const curve = new T.CatmullRomCurve3(path.map((p) => new V(...p)));
      const frames = curve.computeFrenetFrames(segments, false);
      let prev, old;
      for (let k = 0; k <= segments; k++) {
        const t = k / segments,
          origin = curve.getPointAt(t),
          radius = r0 * (1 - t) + r1 * t;
        const layer = [],
          tints = [];
        for (let j = 0; j < n; j++) {
          const a = (j * TAU) / n,
            rad =
              radius *
              (1 + 0.085 * sin(a * 5 + t * 4) + 0.063 * sin(a * 8 + t * 2));
          const normal = frames.normals[k]
            .clone()
            .multiplyScalar(cos(a))
            .addScaledVector(frames.binormals[k], sin(a));
          layer.push(origin.clone().addScaledVector(normal, rad).toArray());
          const shade =
            0.51 +
            0.55 *
              Math.max(
                0,
                -0.52 * normal.x + 0.76 * normal.y + 0.28 * normal.z,
              ) +
            0.07 * cos(a * 5 + t * 2);
          const tone = color(base, shade);
          tone[2] += 2;
          tints.push(tone);
        }
        if (k)
          for (let j = 0; j < n; j++) {
            const i = (j + 1) % n;
            p.push(
              ...layer[j],
              ...layer[i],
              ...prev[j],
              ...prev[i],
              ...prev[j],
              ...layer[i],
            );
            c.push(
              ...tints[j],
              ...tints[i],
              ...old[j],
              ...old[i],
              ...old[j],
              ...tints[i],
            );
          }
        prev = layer;
        old = tints;
      }
    }
    function tree(x, y, z, h) {
      let a = [x, y - 0.71, z],
        b = [x - 0.049 * h, y + 0.385 * h, z],
        d = [x + 0.04 * h, y + h * 0.8, z];
      branch(
        [
          a,
          [x + 0.033 * h, y + 0.19 * h, z - 0.035 * h],
          b,
          [x - 0.035 * h, y + 0.57 * h, z - 0.02 * h],
          d,
        ],
        h * 0.056,
        h * 0.009,
        0x764635,
      );
      for (let j = 0; j < 7; j++) {
        let an = j * 0.898;
        branch(
          [
            [x + 0.27, y + h * 0.179, z - 0.22],
            [x + 0.08 + 0.31 * cos(an), y + 0.24, z - 0.084 + 0.31 * sin(an)],
            [x + 0.92 * cos(an), y - 0.22, z + 0.92 * sin(an)],
          ],
          0.195,
          0.067,
          0x613925,
        );
      }
      for (let i = 0; i < 12; i++) {
        let an = i * 2.4,
          rad = h * (0.438 - 0.026 * i);
        let q = [
          x + rad * cos(an),
          y + h * (0.535 + 0.038 * i),
          z + rad * sin(an),
        ];
        let m = [
          x + 0.5 * rad * cos(an),
          q[1] - 0.128 * h,
          z + 0.57 * rad * sin(an),
        ];
        let joint = i < 5 ? b : [x - 0.035 * h, y + 0.57 * h, z - 0.02 * h];
        branch(
          [
            joint,
            [
              joint[0] + 0.24 * rad * cos(an + 0.18),
              joint[1] + h * 0.049,
              joint[2] + 0.22 * rad * sin(an + 0.18),
            ],
            m,
            [
              x + 0.75 * rad * cos(an - 0.06),
              q[1] - 0.096 * h,
              z + 0.77 * rad * sin(an - 0.06),
            ],
            q,
          ],
          h * (0.017 - 0.00041 * i),
          0.021,
          0x744833,
        );
        for (let l = 0; l < 7; l++) {
          let angle = l * 2.399 + an,
            r = h * (0.107 + 0.104 * rnd());
          let end = [
            q[0] + Math.cos(angle) * r,
            q[1] + h * 0.04 * rnd(),
            q[2] + Math.sin(angle) * r,
          ];
          limb(q, end, 0.041, 0.008, 0x61351b);
          if (!kind)
            limb(
              end,
              [end[0] + 0.13, end[1] + 0.28, end[2] - 0.14],
              0.016,
              0.001,
              0x612d18,
            );
        }
        foliage.cluster(...q, h, kind === 0);
      }
    }
    if (kind === 0) {
      for (let i = 0; i < 930; i++) {
        let x = rnd() * size,
          z = -rnd() * size,
          a = x + X,
          b = S - z;
        if (Math.abs(a) < 12 && Math.abs(b) < 14 && a > 1.8 && b > 8) continue;
        let y = hill(a, b);
        if (y < 1.6 || y > 440) continue;
        let h = (0.13 + rnd() * 0.33) * (0.79 + 0.32 * sin(a * 2 + cos(b * 3))),
          flowers = rnd() < 0.053;
        let clr = rnd() < 0.43 ? 0xf2c568 : 0x93ac44;
        for (let j = 0; j < 5; j++) {
          let r = rnd() * TAU,
            u = x + sin(r) * 0.1,
            v = z + cos(r) * 0.1,
            w = 0.007 + rnd() * 0.017,
            top = [
              u + 0.18 * h + sin(r) * 0.48 * h,
              y + h * (0.58 + 0.55 * rnd()),
              v + 0.44 * h * cos(r),
            ];
          let l = color(clr, 0.16 + rnd() * 0.26),
            m = color(clr, 0.65 + 0.46 * rnd());
          m[0] += 3;
          let mid = [
            u + 0.31 * (top[0] - u),
            y + 0.6 * (top[1] - y),
            v + 0.34 * (top[2] - v),
          ];
          let left = [u - w, y - 0.082, v],
            right = [u + w, y - 0.082, v + w],
            L = [mid[0] - w * 0.61, mid[1], mid[2]],
            R = [mid[0] + w * 0.61, mid[1], mid[2] + w * 0.6];
          let mm = color(clr, 0.48 + rnd() * 0.23);
          mm[0] += 2;
          p.push(
            ...left,
            ...right,
            ...L,
            ...L,
            ...right,
            ...R,
            ...L,
            ...R,
            ...top,
          );
          c.push(...l, ...l, ...mm, ...mm, ...l, ...mm, ...mm, ...mm, ...m);
          if (flowers && j === 0) {
            let tint = rnd() > 0.4 ? 0xff6d27 : 0xffefd6;
            for (let petal = 0; petal < 7; petal++) {
              let an = (petal * TAU) / 7,
                f = 0.052 + 0.021 * rnd();
              let point = (a, r, h) => [
                top[0] + r * cos(a),
                top[1] + h,
                top[2] + r * sin(a),
              ];
              let col = color(tint, 0.75 + rnd() * 0.34);
              tri(
                top,
                point(an - 0.39, f, 0.02),
                point(an + 0.39, f, 0.034),
                col,
              );
            }
            rock(...top, 0.021, 0.018, 0.021, 0xffb530, 0.12);
          }
        }
      }
      for (let i = 0; i < 16; i++) {
        let x = rnd() * size,
          z = -rnd() * size,
          y = hill(X + x, S - z),
          w = 0.055 + rnd() ** 4 * 0.5;
        if (
          y > 0 &&
          Math.hypot(X + x, S - z) > 3 &&
          Math.hypot(X + x - 5.05, S - z - 11.65) > 3.6
        )
          rock(x, y, z, w, 0.62 * w, w * 0.9, 0x697074, 0.3);
      }
      if (X === -size && S === size) {
        tree(size - 6.4, hill(-6.4, 9.8), size - 9.8, 7.65);
      }
    } else if (kind === 1) {
      for (let i = 0; i < 12; i++) {
        let x = rnd() * size,
          z = -rnd() * size,
          y = hill(X + x, S - z),
          r = Math.hypot(X + x, S - z);
        if (y < -0.2 || r < 15 || y > 430) continue;
        let w = 0.32 + rnd() ** 4 * 3;
        if (i === 0 && r > 30 && rnd() > 0.5) tree(x, y, z, 4 + rnd() * 6);
        else
          rock(
            x,
            y - 0.14,
            z,
            w,
            w * (0.6 + rnd()),
            w * 0.88,
            0x596069,
            0.31,
            true,
          );
      }
    } else {
      for (let i = 0; i < 620; i++) {
        let x = rnd() * size,
          z = -rnd() * size,
          a = X + x,
          b = S - z,
          r = Math.hypot(a, b);
        let y = hill(a, b);
        if (
          r < 29 ||
          y < 1 ||
          y > 320 ||
          sin(a * 0.031) + cos(b * 0.045) + sin((a + b) * 0.062) + rnd() * 2 <
            0.62
        )
          continue;
        let height = 3 + rnd() * 11;
        foliage.pine(x, y, z, height);
      }
    }
    let geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(p, 3));
    geo.setAttribute("color", new T.Float32BufferAttribute(c, 3));
    let mesh = new T.Mesh(geo, mat);
    let canopy = foliage.mesh();
    if (canopy) mesh.add(canopy);
    scene.add(mesh);
    return mesh;
  }
  return (x, s, h, t, l) => {
    leafMat.uniforms.time.value = t;
    leafMat.uniforms.light.value = l;
    mat.uniforms.time.value = t;
    mat.uniforms.light.value = l;
    let used = new Set();
    for (let [kind, size, limit] of [
      [0, 8, 22],
      [1, 32, 110],
      [2, 160, 920],
    ]) {
      if (h > limit * 1.2 || Math.abs(x) > 802242000) continue;
      let r = Math.ceil(limit / size);
      for (let i = -r; i <= r; i++)
        for (let j = -r; j <= r; j++) {
          let X = (Math.floor(x / size) + i) * size,
            S = (Math.floor(s / size) + j) * size;
          if (Math.hypot(X - x + size / 2, S - s + size / 2) > limit) continue;
          let id = kind + "," + X + "," + S;
          let mesh = tiles.get(id);
          if (!mesh) {
            mesh = generate(X, S, kind, size);
            tiles.set(id, mesh);
          }
          mesh.position.set(X - x, 0, s - S);
          used.add(id);
        }
    }
    for (let [id, o] of tiles)
      if (!used.has(id)) {
        scene.remove(o);
        o.traverse((node) => node.geometry.dispose());
        tiles.delete(id);
      }
  };
}
