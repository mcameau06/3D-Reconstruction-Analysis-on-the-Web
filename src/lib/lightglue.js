import { getPipeline, ort } from "./onnx.js";

const KEYPOINTS_PER_IMAGE = 1024;   // fixed by how the model was exported

// The network needs width/height divisible by 8, and big images are slow, so
// the image is shrunk so its long side is at most maxSide.
function inferenceSize(width, height, maxSide) {
    const scale = Math.min(1, maxSide / Math.max(width, height));
    return [
        Math.max(8, Math.round(width * scale / 8) * 8),
        Math.max(8, Math.round(height * scale / 8) * 8),
    ];
}

// Draw the image at inference size and read back its RGBA pixels.
async function readPixels(blob, w, h) {
    const bitmap = await createImageBitmap(blob);
    const canvas = new OffscreenCanvas(w, h);
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(bitmap, 0, 0, w, h);
    bitmap.close();
    return ctx.getImageData(0, 0, w, h).data;
}

// RGBA bytes -> grayscale floats in [0, 1]
function toGray(rgba, w, h) {
    const gray = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) {
        gray[i] = (0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2]) / 255;
    }
    return gray;
}

/*
Keeps one list of keypoints per image. The model re-detects an image's keypoints
for every pair it is in, so "keypoint 42" in one pair is not "keypoint 42" in
another. Detected pixels are integers, so the pixel itself is the identity:
the same pixel always maps to the same index.
*/
function createRegistry(rgbaImages, w, h) {
    const lookup = rgbaImages.map(() => new Map());
    const points = rgbaImages.map(() => []);   // per image: [x, y, x, y, ...]

    // returns the image's own index for the keypoint at pixel (x, y)
    function indexOf(image, x, y) {
        const key = y * w + x;
        let index = lookup[image].get(key);
        if (index === undefined) {
            index = points[image].length / 2;
            lookup[image].set(key, index);
            points[image].push(x, y);
        }
        return index;
    }

    return { indexOf, points };
}

// COLMAP format for one image: pixel centres at +0.5, scaled to the original size
function toFeatures(registry, rgbaImages, [w, h], width, height) {
    const sx = width / w, sy = height / h;

    return registry.points.map((xy, image) => {
        const count = xy.length / 2;
        const keypoints = new Float32Array(count * 6);
        const colors = new Uint8Array(count * 3);

        for (let i = 0; i < count; i++) {
            const x = xy[i * 2], y = xy[i * 2 + 1];
            keypoints.set([(x + 0.5) * sx, (y + 0.5) * sy, 1, 0, 0, 1], i * 6);

            const p = (Math.min(y, h - 1) * w + Math.min(x, w - 1)) * 4;
            colors.set([rgbaImages[image][p], rgbaImages[image][p + 1], rgbaImages[image][p + 2]], i * 3);
        }
        return { width, height, count, keypoints, colors };
    });
}

/*
The model input is interleaved: [L0, R0, L1, R1, ...], so pair i uses
slots 2i (left) and 2i + 1 (right).
*/
function batchTensor(grays, batch, [w, h]) {
    const size = w * h;
    const data = new Float32Array(batch.length * 2 * size);

    batch.forEach(([a, b], i) => {
        data.set(grays[a], 2 * i * size);
        data.set(grays[b], (2 * i + 1) * size);
    });

    return new ort.Tensor("float32", data, [batch.length * 2, 1, h, w]);
}

/*
Core of the wrapper, working on pixels that are already decoded.
  rgbaImages  RGBA pixels of every image at inference size [w, h]
  pairs       [[a, b], ...] with a < b
Returns { features, matches } in the shape reconstruct() expects.
*/
export async function matchBatches(session, rgbaImages, pairs, size, { width, height, batchSize = 4, onProgress } = {}) {
    const [w, h] = size;
    const grays = rgbaImages.map(rgba => toGray(rgba, w, h));
    const registry = createRegistry(rgbaImages, w, h);
    const matches = [];

    for (let start = 0; start < pairs.length; start += batchSize) {
        const batch = pairs.slice(start, start + batchSize);

        const out = await session.run({
            [session.inputNames[0]]: batchTensor(grays, batch, size),
        });

        // keypoints: (2B, 1024, 2), the same interleaved order as the input
        // matches:   (M, 3) rows of [pair in batch, left keypoint, right keypoint]
        const kp = out.keypoints.data;
        const rows = out.matches.data;

        // this batch's pairs, with every detected keypoint mapped to the image's own index
        const found = batch.map(([a, b], i) => ({
            a, b, ia: [], ib: [],
            left: toImageIndices(registry, a, kp, 2 * i, w),
            right: toImageIndices(registry, b, kp, 2 * i + 1, w),
        }));

        for (let r = 0; r < rows.length; r += 3) {
            const pair = found[Number(rows[r])];
            pair.ia.push(pair.left[Number(rows[r + 1])]);
            pair.ib.push(pair.right[Number(rows[r + 2])]);
        }

        for (const { a, b, ia, ib } of found) {
            matches.push({ a, b, ia: Uint32Array.from(ia), ib: Uint32Array.from(ib) });
        }
        onProgress?.(matches.length, pairs.length);
    }

    return { features: toFeatures(registry, rgbaImages, size, width, height), matches };
}

// this slot's 1024 detected keypoints -> the image's own keypoint indices
function toImageIndices(registry, image, kp, slot, w) {
    const indices = new Uint32Array(KEYPOINTS_PER_IMAGE);
    for (let k = 0; k < KEYPOINTS_PER_IMAGE; k++) {
        const at = (slot * KEYPOINTS_PER_IMAGE + k) * 2;
        indices[k] = registry.indexOf(image, Number(kp[at]), Number(kp[at + 1]));
    }
    return indices;
}

/*
SuperPoint + LightGlue for a list of prepared images ({ name, data, width, height }).
Replaces both feature extraction and matching.
*/
export async function batchedLightGlue(images, pairs, { maxSide = 1024, batchSize = 4, onProgress } = {}) {
    const session = await getPipeline();
    const { width, height } = images[0];          // prepareImages makes them all the same size
    const size = inferenceSize(width, height, maxSide);

    const rgbaImages = [];
    for (const image of images) rgbaImages.push(await readPixels(image.data, ...size));

    return matchBatches(session, rgbaImages, pairs, size, { width, height, batchSize, onProgress });
}
