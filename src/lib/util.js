import { exhaustivePairs, sequentialPairs, toColmapBinary } from "colmap-wasm";


/*
returns a  N x 2 array with the image indices
*/
export function generateImagePairs(state){
    if (state.matchingStrategy === "sequential" ){
        return sequentialPairs(state.images.length,{window:state.window,loop:state.loop});
    }
    else { 
        return exhaustivePairs(state.images.length);
    }
}


export async function prepareImages(files, maxSize = 1600) {
    const images = [];

    for (const file of files) {
        const bitmap = await createImageBitmap(file);

        const scale = Math.min(
            1,
            maxSize / Math.max(bitmap.width, bitmap.height)
        );

        const canvas = new OffscreenCanvas(
            Math.round(bitmap.width * scale),
            Math.round(bitmap.height * scale)
        );

        const ctx = canvas.getContext("2d");

        ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

        bitmap.close();

        const data = await canvas.convertToBlob({
            type: "image/jpeg",
            quality: 0.92
        });

        images.push({ name: file.name, data, width: canvas.width, height: canvas.height });
    }

    // all images share one camera, so they must all be the same size
    const { width, height } = images[0];
    const odd = images.find(img => img.width !== width || img.height !== height);
    if (odd) {
        throw new Error(
            `Images must all be the same size: ${images[0].name} is ${width}x${height}, ` +
            `${odd.name} is ${odd.width}x${odd.height}`
        );
    }

    return images;
}


// The raw feature matches the matcher found between two photos.
// `matches` is the matcher's output: [{ a, b, ia, ib }], where ia[k] in photo a
// matched ib[k] in photo b. Returns [keypoint in i, keypoint in j] for each
// match, or [] if the two photos were never matched directly.
export function featureMatchesBetween(matches, i, j) {
    const pair = matches.find(m => (m.a === i && m.b === j) || (m.a === j && m.b === i));
    if (!pair) return [];

    const [mine, theirs] = pair.a === i ? [pair.ia, pair.ib] : [pair.ib, pair.ia];
    return Array.from(mine, (keypoint, k) => [keypoint, theirs[k]]);
}
