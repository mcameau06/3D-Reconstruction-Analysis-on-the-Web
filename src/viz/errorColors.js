import * as THREE from 'three';

// The heatmap scale is fixed, not stretched to each reconstruction's own
// minimum and maximum, so two reconstructions can be compared by colour.
// An error of 0 px is green and an error of ERROR_MAX px or more is red.
export const ERROR_MAX = 4;   // pixels

const UNKNOWN = new THREE.Color(0x808080);

// The colour of a reprojection error (in pixels): green, through yellow, to red.
export function errorColor(error, target = new THREE.Color()) {
    if (!Number.isFinite(error)) return target.copy(UNKNOWN);

    const t = Math.min(Math.max(error / ERROR_MAX, 0), 1);
    return target.setHSL((1 - t) / 3, 1, 0.5, THREE.SRGBColorSpace);   // hue 120 degrees (green) down to 0 (red)
}
