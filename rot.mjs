// Rotation machinery for the cube solver: relabel a cube into a rotated frame,
// solve there, map the moves back.
// Faces: U=0 R=1 F=2 D=3 L=4 B=5 (kit's FACES order). Facelet index = face*9 + r*3 + c.
// A facelet is identified by (position point, face normal): three stickers of one
// corner share a point but have different normals.
export const FACES = 'URFDLB';

const NORMALS = [[0, 1, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0], [-1, 0, 0], [0, 0, -1]];

// 3D coords of a facelet (face, r, c) — x: R+, y: U+, z: F+.
function coords(face, r, c) {
  switch (face) {
    case 0: return [c - 1, 1, r - 1];      // U
    case 1: return [1, 1 - r, 1 - c];      // R
    case 2: return [c - 1, 1 - r, 1];      // F
    case 3: return [c - 1, -1, 1 - r];     // D
    case 4: return [-1, 1 - r, c - 1];     // L
    case 5: return [1 - c, 1 - r, -1];     // B
  }
}
const key = (p, n) => p.join(',') + '|' + n.join(',');
const POS = new Map(); // "x,y,z|nx,ny,nz" -> facelet index
for (let f = 0; f < 6; f++) for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++)
  POS.set(key(coords(f, r, c), NORMALS[f]), f * 9 + r * 3 + c);

/** All 24 proper rotation matrices (rows: new coords as combos of old x,y,z). */
export function rotations() {
  const out = [];
  const perms = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
  const signs = [];
  for (const a of [1, -1]) for (const b of [1, -1]) for (const c of [1, -1]) signs.push([a, b, c]);
  for (const p of perms) {
    let inv = 0;
    for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) if (p[i] > p[j]) inv++;
    for (const s of signs) {
      const det = (inv % 2 === 0 ? 1 : -1) * s[0] * s[1] * s[2];
      if (det !== 1) continue;
      out.push({ p, s });
    }
  }
  return out;
}
const applyMat = (m, v) => [m.s[0] * v[m.p[0]], m.s[1] * v[m.p[1]], m.s[2] * v[m.p[2]]];

/**
 * Build the relabeling for rotation matrix m:
 *   posMap[i] = new position index of the facelet at old position i
 *   faceMap[f] = new face index of old face f
 * Relabeled string: s2[posMap[i]] = FACES[faceMap[FACES.indexOf(s[i])]].
 * A move (face f, power p) in the new frame is (faceMap^-1(f), p) in the old frame.
 */
export function buildRelabel(m) {
  const posMap = new Int8Array(54);
  for (let i = 0; i < 54; i++) {
    const f = (i / 9) | 0, r = ((i / 3) | 0) % 3, c = i % 3;
    const nc = applyMat(m, coords(f, r, c));
    const nn = applyMat(m, NORMALS[f]);
    posMap[i] = POS.get(key(nc, nn));
  }
  const faceMap = new Int8Array(6);
  for (let f = 0; f < 6; f++) {
    const nn = applyMat(m, NORMALS[f]);
    faceMap[f] = NORMALS.findIndex((cc) => cc[0] === nn[0] && cc[1] === nn[1] && cc[2] === nn[2]);
  }
  const invFace = new Int8Array(6);
  for (let f = 0; f < 6; f++) invFace[faceMap[f]] = f;
  return { posMap, faceMap, invFace };
}

export function relabelString(s, rel) {
  const out = new Array(54);
  for (let i = 0; i < 54; i++) out[rel.posMap[i]] = FACES[rel.faceMap[FACES.indexOf(s[i])]];
  return out.join('');
}

/** Map a move number (face*3+power) from the new frame back to the old frame. */
export function unmapMove(m, rel) {
  const face = (m / 3) | 0, pow = m % 3;
  return rel.invFace[face] * 3 + pow;
}
