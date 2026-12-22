// Keypoint positions (not descriptors) are saved so the gallery can draw
// matches after a refresh. They are small compared with the descriptors.
import { get, set, del } from "idb-keyval";

// Bump VERSION if the saved format changes, so old saves are ignored.
const VERSION = 1;
const KEY = `reconstruction-viz:v${VERSION}:keypoints`;

// returns the saved keypoints (one Float32Array per image, 6 numbers per
// keypoint: x, y and the affine shape), or [] if there are none or reading fails
export async function loadKeypoints() {
    try {
        return (await get(KEY)) ?? [];
    } catch {
        return [];
    }
}

export async function saveKeypoints(keypoints) {
    try {
        await set(KEY, keypoints);
    } catch {
        // storage blocked or full: keep working without saving
    }
}

export async function clearKeypoints() {
    try {
        await del(KEY);
    } catch {
        // storage blocked: nothing to clear
    }
}
