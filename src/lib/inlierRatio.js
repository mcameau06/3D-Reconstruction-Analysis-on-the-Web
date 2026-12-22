import { Matrix3, Vector3 } from 'three';

function fundamental({ focal: f, cx, cy }, a, b) {
  const R1 = new Matrix3().set(...a.R);
  const R = new Matrix3().set(...b.R).multiply(R1.transpose());
  const [x, y, z] = new Vector3(...b.t).sub(new Vector3(...a.t).applyMatrix3(R)).toArray();
  const tx = new Matrix3().set(0, -z, y, z, 0, -x, -y, x, 0);
  const Kinv = new Matrix3().set(f, 0, cx, 0, f, cy, 0, 0, 1).invert();
  return Kinv.clone().transpose().multiply(tx).multiply(R).multiply(Kinv);
}

// For each match of a pair, 1 if it is an inlier and 0 if not (a Uint8Array in
// the order of ia and ib), or null if that cannot be told.
export function inlierMask({ camera, images }, features, { a, b, ia, ib }, threshold = 4) {
  if (!images[a].registered || !images[b].registered || !ia.length) return null;
  const e = fundamental(camera, images[a], images[b]).elements;
  const p = features[a].keypoints, q = features[b].keypoints;
  const mask = new Uint8Array(ia.length);
  for (let i = 0; i < ia.length; i++) {
    const x = p[ia[i] * 6], y = p[ia[i] * 6 + 1];
    const u = q[ib[i] * 6], v = q[ib[i] * 6 + 1];
    const l0 = e[0]*x + e[3]*y + e[6], l1 = e[1]*x + e[4]*y + e[7], l2 = e[2]*x + e[5]*y + e[8];
    const m0 = e[0]*u + e[1]*v + e[2], m1 = e[3]*u + e[4]*v + e[5];
    const r = u*l0 + v*l1 + l2;
    if (r*r / (l0*l0 + l1*l1 + m0*m0 + m1*m1) < threshold*threshold) mask[i] = 1;
  }
  return mask;
}

export function inlierRatio(reconstruction, features, pair, threshold = 4) {
  const mask = inlierMask(reconstruction, features, pair, threshold);
  if (!mask) return null;
  return mask.reduce((sum, m) => sum + m, 0) / mask.length;
}
