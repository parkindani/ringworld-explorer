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
varying vec3 tint;uniform float time;
void main(){tint=color;
vec3 p=(modelMatrix*vec4(position,1.)).xyz;
if(color.r>2.){tint.r-=3.;p.x+=.043*sin(time*1.8+p.x+p.z*.4)+.018*sin(time*3.6+p.z*3.);}
gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
#include <logdepthbuf_vertex>
}`,
  fragmentShader: `
varying vec3 tint;uniform float light;
#include <logdepthbuf_pars_fragment>
void main(){
#include <logdepthbuf_fragment>
gl_FragColor=vec4(mix(tint*vec3(.17,.29,.46)+vec3(.008,.018,.04),tint,light),1.);}`,
});
export function nature(scene, hill, rng) {
  let tiles = new Map();
  function generate(X, S, kind, size) {
    let rnd = rng(
        Math.imul(Math.round(X / size), 17921) ^
          Math.imul(Math.round(S / size), 477781) ^
          (kind * 3211),
      ),
      p = [],
      c = [];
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
    function tree(x, y, z, h) {
      let a = [x, y - 0.45, z],
        b = [x - 0.06 * h, y + 0.39 * h, z],
        d = [x + 0.04 * h, y + h * 0.8, z];
      limb(a, b, h * 0.054, h * 0.036, 0x5b3a32, 8);
      limb(b, d, h * 0.036, h * 0.014, 0x694339);
      for (let i = 0; i < 12; i++) {
        let an = i * 2.4,
          rad = h * (0.44 - 0.026 * i),
          q = [
            x + rad * cos(an),
            y + h * (0.53 + 0.038 * i),
            z + rad * sin(an),
          ];
        let m = [
          x + 0.52 * rad * cos(an),
          q[1] - 0.14 * h,
          z + 0.6 * rad * sin(an),
        ];
        limb(i > 6 ? d : b, m, h * 0.021, h * 0.014, 0x664035);
        limb(m, q, h * 0.014, 0.04, 0x714731);
        for (let j = 0; j < (kind === 0 ? 68 : 8); j++) {
          let u = rnd() * TAU,
            rr = rnd() * 0.151 * h,
            sz = (0.034 + rnd() * (kind === 0 ? 0.063 : 0.11)) * h;
          let px = q[0] + rr * cos(u),
            pz = q[2] + rr * sin(u);
          rock(
            px,
            q[1] + h * 0.065 * rnd(),
            pz,
            sz,
            0.039 * h,
            sz,
            [0xff7230, 0xb72817, 0xffae31, 0xfe4e12][Math.floor(rnd() * 4)],
            0.28,
          );
        }
      }
    }
    if (kind === 0) {
      for (let i = 0; i < 660; i++) {
        let x = rnd() * size,
          z = -rnd() * size,
          a = x + X,
          b = S - z;
        if (Math.abs(a) < 12 && Math.abs(b) < 14 && a > 1.8 && b > 8) continue;
        let y = hill(a, b);
        if (y < 1.6 || y > 440) continue;
        let h = (0.13 + rnd() * 0.33) * (0.79 + 0.32 * sin(a * 2 + cos(b * 3))),
          flowers = rnd() < 0.068;
        let clr = rnd() < 0.43 ? 0xe5bd54 : 0x92ab35;
        for (let j = 0; j < 5; j++) {
          let r = rnd() * TAU,
            u = x + sin(r) * 0.1,
            v = z + cos(r) * 0.1,
            w = 0.012 + rnd() * 0.025,
            top = [
              u + 0.18 * h + sin(r) * 0.48 * h,
              y + h * (0.58 + 0.55 * rnd()),
              v + 0.44 * h * cos(r),
            ];
          let l = color(clr, 0.16 + rnd() * 0.26),
            m = color(clr, 0.65 + 0.46 * rnd());
          m[0] += 3;
          p.push(u - w, y - 0.11, v, u + w, y - 0.11, v + w, ...top);
          c.push(...l, ...l, ...m);
          if (flowers && j === 0)
            rock(
              top[0],
              top[1],
              top[2],
              0.054,
              0.038,
              0.052,
              rnd() > 0.3 ? 0xff702e : 0xffeabd,
              0.31,
            );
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
      for (let i = 0; i < 355; i++) {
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
            0.84
        )
          continue;
        let h = 3 + rnd() * 11,
          co = rnd() > 0.92 ? 0x546931 : rnd() > 0.5 ? 0x164137 : 0x1a3029;
        limb([x, y - 3, z], [x, y + h * 0.82, z], h * 0.132, 0, 0x262c28, 3);
        for (let j = 0; j < 4; j++)
          limb(
            [x, y + h * (j * 0.16 + 0.05), z],
            [x, y + h * (j * 0.16 + 0.53), z],
            h * (0.22 - 0.03 * j),
            0,
            co,
            5,
          );
      }
    }
    let geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(p, 3));
    geo.setAttribute("color", new T.Float32BufferAttribute(c, 3));
    let mesh = new T.Mesh(geo, mat);
    scene.add(mesh);
    return mesh;
  }
  return (x, s, h, t, l) => {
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
        o.geometry.dispose();
        tiles.delete(id);
      }
  };
}
