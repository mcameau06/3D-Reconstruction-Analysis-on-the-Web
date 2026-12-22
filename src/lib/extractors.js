import { extractFeatures} from "colmap-wasm";

// accepts a list of image files

/*
options params for extract features
masks	Array of Blob or null	Masks specifying which image regions to ignore
workers	number	Number of Web Workers for parallel SIFT extraction
onProgress	function	Callback receiving completed and total image counts
signal	AbortSignal	Allows cancellation of feature extraction

returns features, descriptors, colors
        n x 6, n x 128, n x 3
*/
export default function siftFeatureExtraction(imageFiles,options) {
    console.log("Extraction in progress")
    return extractFeatures(imageFiles,options);
}

