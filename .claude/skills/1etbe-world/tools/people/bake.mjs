// 把 people.mjs 的人切成網格、減面、算骨頭權重與方向遮蔽（光從前後左右照過來各被擋住多少），存成 people.bin（gzip）
//   在 repo 外面放依賴：npm i meshoptimizer；node bake.mjs <輸出檔> [只做哪幾個,逗號分隔] [格子大小 m]
import { writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { carve, dist } from './sdf.mjs';
import { PEOPLE, build, HEAD } from './people.mjs';
const req = createRequire(process.cwd() + '/x.js');
const { MeshoptSimplifier } = await import(pathToFileURL(req.resolve('meshoptimizer')).href);
await MeshoptSimplifier.ready;

const [out = 'people.bin', only = '', H = '0.0045'] = process.argv.slice(2), h = +H;
const keys = only ? only.split(',') : Object.keys(PEOPLE);
const TRI = [4600, 1400];   // 近看、遠看（手機）的三角形數
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// 一個通道一個通道存、只存和前一個頂點的差（gzip 後小很多；網頁上再加回來）
const planes = (a, k, T) => { const n = a.length / k, r = new T(a.length); for (let c = 0; c < k; c++) { let p = 0; for (let i = 0; i < n; i++) { r[c * n + i] = a[i * k + c] - p; p = a[i * k + c]; } } return push(split(r)); };
const split = (r) => { if (r.BYTES_PER_ELEMENT === 1) return r; const o = new Uint8Array(r.length * 2); for (let i = 0; i < r.length; i++) { const z = ((r[i] << 16 >> 16) << 1) ^ ((r[i] << 16 >> 16) >> 15); o[i] = z & 255; o[r.length + i] = (z >> 8) & 255; } return o; };
const head = { people: [] }, chunks = []; let off = 0;
const push = (a) => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), pad = (4 - (b.length % 4)) % 4; const o = off; chunks.push(b, Buffer.alloc(pad)); off += b.length + pad; return o; };

for (const key of keys) {
  const t0 = Date.now(), { mod, J } = build(key), { f, near } = mod;
  const { P, I } = carve(mod, [[-0.5, -0.012, -0.36], [0.5, 1.84, 0.32]], h), nv = P.length / 3;
  // 只留最大的一塊加上夠大的配件（丟掉浮在空中的碎屑）
  const uf = Int32Array.from({ length: nv }, (_, i) => i), find = (a) => { while (uf[a] !== a) a = uf[a] = uf[uf[a]]; return a; };
  for (let i = 0; i < I.length; i += 3) { const a = find(I[i]), b = find(I[i + 1]), c = find(I[i + 2]); uf[b] = a; uf[c] = a; }
  const cnt = new Map(); for (let i = 0; i < nv; i++) { const r = find(i); cnt.set(r, (cnt.get(r) || 0) + 1); }
  const idx0 = []; for (let i = 0; i < I.length; i += 3) if (cnt.get(find(I[i])) > 60) idx0.push(I[i], I[i + 1], I[i + 2]);
  // 每個頂點：推到真正的表面、法線、材質距離、骨頭
  const N = new Float32Array(nv * 3), M = new Float32Array(nv * 8), BW = new Uint8Array(nv * 4), e = h * 0.4;
  for (let v = 0; v < nv; v++) {
    let x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2], nx, ny, nz; const L = near(x, y, z, 0.05);
    for (let it = 0; it < 3; it++) {
      const a = f(x + e, y - e, z - e, L), b = f(x - e, y - e, z + e, L), c = f(x - e, y + e, z - e, L), d = f(x + e, y + e, z + e, L);
      nx = a - b - c + d; ny = -a - b + c + d; nz = -a + b - c + d; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      if (it === 2) break;
      const s = clamp((a + b + c + d) / 4, -h, h) * 0.8; x -= nx * s; y -= ny * s; z -= nz * s;
    }
    P.set([x, y, z], v * 3); N.set([nx, ny, nz], v * 3);
    const md = new Array(8).fill(1), bw = new Array(13).fill(0); let mn = 1; const ds = [];
    for (const p of L) { const d = dist(p, x, y, z); if (p.cut) { for (const q of ds) q[1] = Math.max(q[1], -d); continue; } ds.push([p, d]); }   // 被挖掉的地方不算
    for (const [p, d] of ds) { if (d < md[p.m]) md[p.m] = d; if (d < mn) mn = d; }
    for (let i = 0; i < 8; i++) M[v * 8 + i] = 1 - clamp((md[i] - mn) / 0.024, 0, 1);
    for (const [p, d] of ds) { const w = Math.exp(-(d - mn) / 0.011); if (w < 0.004) continue; if (typeof p.b === 'number') bw[p.b] += w; else { const [a, b, t] = p.b(x, y, z); bw[a] += w * (1 - t); bw[b] += w * t; } }
    const o = bw.map((w, i) => [w, i]).sort((a, b) => b[0] - a[0]);
    BW.set([o[0][1], o[1][1], Math.round(255 * o[1][0] / (o[0][0] + o[1][0] || 1)), 0], v * 4);
  }
  // 減面：頭的部分先放大再算誤差，臉的細節才留得住；法線與材質也算進誤差
  const Q = new Float32Array(nv * 3);
  for (let v = 0; v < nv; v++) { const y = P[v * 3 + 1], k = 1 + 1.35 * clamp((y - 1.49) / 0.05, 0, 1); Q[v * 3] = P[v * 3] * k; Q[v * 3 + 1] = 1.49 + (y - 1.49) * (y > 1.49 ? 2.35 : 1); Q[v * 3 + 2] = P[v * 3 + 2] * k; }
  const A = new Float32Array(nv * 11); for (let v = 0; v < nv; v++) { A.set(N.subarray(v * 3, v * 3 + 3), v * 11); A.set(M.subarray(v * 8, v * 8 + 8), v * 11 + 3); }
  const wt = [0.35, 0.35, 0.35, ...new Array(8).fill(0.22)];
  const lod = (src, n) => MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(src), Q, 3, A, 11, wt, null, n * 3, 1, [])[0];
  const I0 = lod(idx0, TRI[0]), I1 = lod(I0, TRI[1]);
  // 頂點照三角形出現的順序排（相鄰的靠在一起，差值小，壓縮得更小）
  const map = new Map(), used = []; for (const i of I0) if (!map.has(i)) { map.set(i, used.length); used.push(i); }
  // 方向遮蔽：左右前後（仰角約 25°）各射幾條線，看走多遠會撞到自己
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]], vis = new Uint8Array(used.length * 4), ao = new Uint8Array(used.length);
  used.forEach((v, n) => {
    const o = [0, 1, 2].map((i) => P[v * 3 + i] + N[v * 3 + i] * 0.006), g = N.subarray(v * 3, v * 3 + 3);
    const ray = (d) => { let t = 0.004, r = 1; for (let i = 0; i < 26 && t < 0.75; i++) { const q = f(o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t); if (q < 0.0008) return 0; r = Math.min(r, 9 * q / t); t += clamp(q, 0.005, 0.12); } return r; };
    dirs.forEach(([a, c], i) => { let s = 0; for (const [el, az] of [[0.42, 0], [0.25, 0.3], [0.25, -0.3], [0.65, 0.15]]) { const X = a * Math.cos(az) - c * Math.sin(az), Z = a * Math.sin(az) + c * Math.cos(az); s += ray([X * Math.cos(el), Math.sin(el), Z * Math.cos(el)]); } vis[n * 4 + i] = s / 4 * 255; });
    let a = 0; for (const [s, w] of [[0.012, 0.3], [0.045, 0.35], [0.12, 0.35]]) a += w * clamp(f(P[v * 3] + g[0] * s, P[v * 3 + 1] + g[1] * s, P[v * 3 + 2] + g[2] * s) / s, 0, 1);
    ao[n] = a * 255;
  });
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const v of used) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], P[v * 3 + i]); hi[i] = Math.max(hi[i], P[v * 3 + i]); }
  const m = used.length, pos = new Uint16Array(m * 3), nor = new Uint8Array(m * 3), ma = new Uint8Array(m * 4), mb = new Uint8Array(m * 4), bo = new Uint8Array(m * 4);
  used.forEach((v, n) => {
    for (let i = 0; i < 3; i++) { pos[n * 3 + i] = Math.round((P[v * 3 + i] - lo[i]) / (hi[i] - lo[i]) * 4095); nor[n * 3 + i] = Math.round(N[v * 3 + i] * 60) + 64; }
    for (let i = 0; i < 4; i++) { ma[n * 4 + i] = Math.round(M[v * 8 + i] * 15) * 17; mb[n * 4 + i] = Math.round(M[v * 8 + 4 + i] * 15) * 17; }
    bo.set([BW[v * 4], BW[v * 4 + 1], Math.round(BW[v * 4 + 2] / 8) * 8, ao[n] & 0xf8], n * 4);
  });
  const p = PEOPLE[key], ix = (a) => Uint16Array.from(a, (i) => map.get(i));
  const lo1 = ix(I1), hi1 = ix(I0); for (let i = 0; i < vis.length; i++) vis[i] = Math.round(vis[i] / 17) * 17;
  head.people.push({ key, n: m, lo, hi, joints: J.map((q) => q.map((c) => +c.toFixed(4))), glasses: p.glasses || 0, lips: p.lips || 0, brow: p.brow ?? 1, age: p.age || 0, pos: planes(pos, 3, Uint16Array), nor: planes(nor, 3, Uint8Array), ma: planes(ma, 4, Uint8Array), mb: planes(mb, 4, Uint8Array), bo: planes(bo, 4, Uint8Array), vis: planes(vis, 4, Uint8Array), idx: [[planes(hi1, 1, Uint16Array), hi1.length], [planes(lo1, 1, Uint16Array), lo1.length]] });
  console.log(key, 'verts', nv, '→', m, 'tris', hi1.length / 3, lo1.length / 3, ((Date.now() - t0) / 1000).toFixed(1) + 's');
}
head.head = HEAD;
let js = Buffer.from(JSON.stringify(head)); js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 32)]);
const len = Buffer.alloc(4); len.writeUInt32LE(js.length);
const raw = Buffer.concat([len, js, ...chunks]), gz = gzipSync(raw, { level: 9 });
writeFileSync(out, gz);
console.log('raw', raw.length, 'gz', gz.length);
