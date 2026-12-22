import { SiftMatcher } from "colmap-wasm";

export default async function siftFeatureMatching(
    descriptors,
    pairs,
    options = {}
) {
    const matcher = await SiftMatcher.create();

    try {
        return await matcher.match(descriptors, pairs, options);
    } finally {
        matcher.destroy();
    }
}
