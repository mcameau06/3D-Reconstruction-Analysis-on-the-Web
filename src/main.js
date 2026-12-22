import initToolBar from './viz/toolbar.js';
//import {drawMatches, drawKeypoints} from './viz/featuresViz.js'
import {generateImagePairs, prepareImages, featureMatchesBetween} from './lib/util.js';
import siftFeatureExtraction from './lib/extractors.js'
import siftFeatureMatching from './lib/matcher.js'
import {batchedLightGlue} from './lib/lightglue.js'
import { reconstruct } from "colmap-wasm";
import {initScene} from "./viz/scene.js";
import {showReconstruction, setErrorHeatmap} from "./viz/reconstruction.js";
import {showCameraPoints} from "./viz/cameraPoints.js";
import {showViewGraph} from "./viz/viewGraph.js";
import {showGallery, showPointGallery, clearGallery} from "./viz/gallery.js";
import {buildCovisibilityGraph, buildMatchingGraph, neighbours, edgeCount} from "./lib/viewGraph.js";
import {computeStats} from "./lib/stats.js";
import {showStats} from "./viz/stats.js";
import {trainSplat} from "./lib/splat.js";
import {splatCanvas, showView} from "./viz/splatView.js";
import {createOrbit} from "./viz/splatOrbit.js";
import {showErrorLegend} from "./viz/errorLegend.js";
import {inlierMask} from "./lib/inlierRatio.js";
import {enableFrustumPicking} from "./viz/frustums.js";
import {findPoint, showPoint} from "./viz/points.js";
import {clearStatus, removeStages, startStage, updateStage, finishStage, failStage, finishAll, getStages, setStages} from './viz/status.js';
import {loadSettings, saveSettings, loadImages, saveImages, loadReconstruction, saveReconstruction, loadStatus, saveStatus, loadKeypoints, saveKeypoints, loadMatches, saveMatches, clearAll} from './lib/storage/index.js';

const state = {
    images: [], // holds an array of file objects
    processedImages:[],
    featureExtractor: "sift",
    featureMatcher: "webgpu",
    matchingStrategy: "sequential",
    window: 8,
    loop: true,

    features:null,
    matches:null,
    reconstruction:null,
    selectedCamera: -1,   // image index whose points are shown, -1 for none
    selectedPoint: -1,    // index into reconstruction.points that was clicked, -1 for none
    showViewGraph: false,
    showStats: false,
    showErrorHeatmap: false,   // colour the points by reprojection error
    view: "sfm",               // what is on screen: "sfm" (point cloud) or "splat"
    graphType: "covisibility",   // or "matching"
    graphs: null,                // { covisibility, matching }
    keypoints: []   // per image, 6 numbers per keypoint
};

// restore the saved settings and images before the toolbar is built
Object.assign(state, loadSettings());
state.images = await loadImages();


const GALLERY_MAX = 12;   // most connected cameras shown in the gallery

const viewer = initScene(document.getElementById("app"));

// colours the points by reprojection error, or by the photos' colours, and shows the key
function updateHeatmap() {
    setErrorHeatmap(viewer, state.showErrorHeatmap);
    showErrorLegend(state.showErrorHeatmap);
}
updateHeatmap();   // before any cloud is shown, so a restored one is coloured right away

function selectCamera(index) {
    if (index !== -1) selectPoint(-1);   // the gallery shows one thing at a time
    state.selectedCamera = index;
    const count = showCameraPoints(viewer, index === -1 ? null : index);
    console.log(index === -1 ? "Camera selection cleared" : `Camera ${index}: ${count} points`);
    updateViewGraph();
    lookThroughSelected();   // the splat view follows the camera dropdown
    toolbar.refresh();   // keep the dropdown in step with a click in the scene
}

// marks a clicked point and says which cameras saw it (-1 clears it)
function selectPoint(index) {
    state.selectedPoint = index;
    const point = index === -1 ? null : viewer.reconstruction.points[index];
    showPoint(viewer, point);
    if (!point) return;

    const names = point.track.map(([image]) => viewer.reconstruction.images[image].name);
    console.log(`Point ${index}: seen by ${names.length} cameras, error ${point.error.toFixed(2)} px`, names);

    // one card per camera, at the point's keypoint in that photo
    showPointGallery({
        camera: viewer.reconstruction.camera,
        point: { index, error: point.error },
        cards: point.track.flatMap(([image, keypoint]) => {
            const keypoints = state.keypoints[image];
            if (!keypoints) return [];   // not saved (an older run)
            return [{ ...photo(image), x: keypoints[6 * keypoint], y: keypoints[6 * keypoint + 1] }];
        })
    });
}

// draws the selected camera's connections, if the view graph is switched on
function updateViewGraph() {
    const index = state.selectedCamera;
    const graph = state.graphs?.[state.graphType];
    const connected = state.showViewGraph && index !== -1 && graph
        ? neighbours(graph, index)
        : null;
    showViewGraph(viewer, index, connected);
    updateGallery(connected);
}

// the photos of one camera, as the gallery wants them
function photo(index) {
    const name = state.reconstruction.images[index].name;
    return {
        name,
        file: state.images.find(file => file.name === name),
        keypoints: state.keypoints[index]
    };
}

// shows the selected camera's matches with its strongest connections
function updateGallery(connected) {
    if (!connected?.length) {
        clearGallery();
        return;
    }

    const index = state.selectedCamera;
    const features = state.keypoints.map(keypoints => ({ keypoints }));

    // how many of the matches between two photos agree with the camera poses
    // of the reconstruction, or null if that cannot be told
    function quality(image) {
        const a = Math.min(index, image);
        const b = Math.max(index, image);
        const pair = state.matches?.find(m => m.a === a && m.b === b);
        if (!pair || !features[a] || !features[b]) return null;

        const mask = inlierMask(state.reconstruction, features, pair);
        if (!mask) return null;

        const inliers = mask.reduce((sum, m) => sum + m, 0);
        // mask[k] belongs to matches[k]: both follow the order of the matcher's pair
        return { inliers, outliers: mask.length - inliers, ratio: inliers / mask.length, mask };
    }

    showGallery({
        camera: state.reconstruction.camera,
        source: photo(index),
        cards: connected.slice(0, GALLERY_MAX).map(({ image }) => ({
            target: photo(image),
            // null when the matches were not saved (an older run)
            matches: state.matches ? featureMatchesBetween(state.matches, index, image) : null,
            quality: quality(image),
            shared: edgeCount(state.graphs.covisibility, index, image)   // 3D points both photos saw
        }))
    });
}

// ---- Gaussian splat ----

const SPLAT_ITERATIONS = 10000;
const SPLAT_STAGES = { decode: "Splat: load photos", seed: "Splat: seed", train: "Splat: train" };

const orbit = createOrbit(splatCanvas);   // drag to orbit the splat
let splatSession = null;
let splatRun = 0;          // numbers the training runs, so an abandoned one can tell
let splatFinished = null;  // resolves when the current training ends or is thrown away
let splatStage = null;     // the library stage the newest status line belongs to
let splatText = "";        // that line's latest text, kept for when it finishes

function setView(view) {
    state.view = view;
    showView(view);
    toolbar.refresh();
}

// The splat numbers its cameras by registered photo, so photo 7 may be camera 5
// if two earlier photos were not registered. Looks through the selected camera.
function lookThroughSelected() {
    const image = state.selectedCamera;
    if (!splatSession || image === -1) return;

    const camera = state.reconstruction.images.slice(0, image).filter(i => i.registered).length;
    if (camera < splatSession.trainer.camMeta.length) {
        orbit.lookLike(splatSession.view.lookThrough(camera));   // dragging continues from here
    }
}

// stops and forgets the trained splat, and goes back to the point cloud
function disposeSplat() {
    splatRun++;
    splatSession?.dispose();
    splatSession = null;
    orbit.stop();
    splatStage = null;
    splatFinished?.();
    setView("sfm");
}

// the library's stages (decode, seed, train) become status lines, one after another
function splatProgress({ stage, done, total, detail }) {
    const name = SPLAT_STAGES[stage];
    if (!name) return;

    if (stage !== splatStage) {
        if (splatStage) finishStage(splatText);
        startStage(name);
        splatStage = stage;
    }

    splatText = stage === "decode" ? `${done}/${total} photos`
        : stage === "seed" ? (detail?.splats ? `${detail.splats.toLocaleString()} splats` : "seeding...")
        : `${done}/${total} iterations`;
    updateStage(splatText);
}

// live numbers on the training line
function splatMetrics({ iter, splats, itersPerSec, psnrTrain }) {
    if (splatStage !== "train") return;
    splatText = `${iter}/${SPLAT_ITERATIONS} iterations, ${splats.toLocaleString()} splats, ${itersPerSec} it/s`
        + (psnrTrain ? `, PSNR ${psnrTrain.toFixed(1)} dB` : "");
    updateStage(splatText);
}

// shows or hides the numbers box under the status lines
function updateStats() {
    showStats(state.showStats ? computeStats({
        imageCount: state.images.length,
        reconstruction: state.reconstruction,
        keypoints: state.keypoints
    }) : null);
}

// shows a reconstruction and fills the camera dropdown to match
function displayReconstruction(reconstruction) {
    showReconstruction(viewer, reconstruction);
    state.selectedCamera = -1;
    state.selectedPoint = -1;
    state.graphs = {
        covisibility: buildCovisibilityGraph(reconstruction),
        matching: buildMatchingGraph(state.matches ?? [])   // empty if the matches were not saved
    };
    toolbar.setCameras(reconstruction.images);
    updateStats();
}

async function runSfM(state) {
  clearStatus();

  startStage("Prepare images");
  const images = await prepareImages(state.images, 1600);
  finishStage(`${images.length} images`);

  const pairs = generateImagePairs(state);
  let features, matches;

  if (state.featureExtractor === "superpoint" && state.featureMatcher === "lightglue") {
    // one model does both, so this is a single stage
    startStage("SuperPoint + LightGlue");
    ({ features, matches } = await batchedLightGlue(images, pairs, {
      onProgress: (done, total) => updateStage(`${done}/${total} pairs`),
    }));
    finishStage(`${features.reduce((sum, f) => sum + f.count, 0)} keypoints, ${matches.reduce((sum, m) => sum + m.ia.length, 0)} matches in ${pairs.length} pairs`);
  } else {
    if (state.featureExtractor === "superpoint" || state.featureMatcher === "lightglue") {
      throw new Error("SuperPoint and LightGlue only work together: set both, or use neither");
    }

    startStage("Extract features");
    features = await siftFeatureExtraction(images, {
      onProgress: (done, total) => updateStage(`${done}/${total} images`),
    });
    finishStage(`${features.reduce((sum, f) => sum + f.count, 0)} keypoints`);

    startStage("Match features");
    matches = await siftFeatureMatching(
      features.map(f => f.descriptors),
      pairs,
      {
        maxRatio: 0.8,
        maxDistance: 0.7,
        crossCheck: true,
        onProgress: (done, total) => updateStage(`${done}/${total} pairs`),
      }
    );
    finishStage(`${matches.reduce((sum, m) => sum + m.ia.length, 0)} matches in ${pairs.length} pairs`);
  }

  startStage("Reconstruct");
  const reconstruction = await reconstruct(
    images.map(img => img.name),
    features,
    matches,
    { seed: 0, onLog: line => console.log(line) }
  );
  const registered = reconstruction.images.filter(img => img.registered).length;
  finishStage(`${registered}/${images.length} images registered, ${reconstruction.points.length} points`);

  finishAll();
  return { images, features, matches, reconstruction };
}

const actions = {
    onSettingsChange: () => saveSettings(state),
    onImagesChange: () => { saveImages(state.images); updateStats(); },
    onStatsToggle: () => updateStats(),
    onHeatmapToggle: () => updateHeatmap(),
    onCameraSelect: index => selectCamera(index),
    onViewGraphChange: () => updateViewGraph(),
    onViewChange: view => {
        showView(view);
        if (view === "splat") lookThroughSelected();
    },
    onTrainSplat: async () => {
        if (!state.reconstruction) return;

        disposeSplat();
        removeStages("Splat:");   // the lines of the last training go; the SfM lines stay
        const run = splatRun;
        const finished = new Promise(resolve => { splatFinished = resolve; });

        try {
            // after a page refresh the resized photos are gone; they are made the same way again
            if (!state.processedImages.length) state.processedImages = await prepareImages(state.images, 1600);

            const session = await trainSplat(state.reconstruction, state.processedImages, splatCanvas, {
                maxIters: SPLAT_ITERATIONS,
                onStage: splatProgress,
                onMetrics: splatMetrics,
                onDone: () => splatFinished?.()
            });

            if (run !== splatRun) {   // something else started while this was loading
                session.dispose();
                return;
            }
            splatSession = session;
            orbit.start(session, state.reconstruction);
            orbit.lookLike(session.trainer.camMeta[0]);   // where trainSplat left the camera
            lookThroughSelected();
            setView("splat");

            await finished;
            if (run === splatRun) finishStage(splatText);
        } catch (error) {
            failStage(error.message);
            console.error("Splat training failed:", error);
            if (run === splatRun) setView("sfm");
        } finally {
            saveStatus(getStages());
        }
    },
    onClearSaved: async () => {
        if (!confirm("Clear all saved settings, images and results?")) return;
        await clearAll();
        location.reload();   // start again from the defaults
    },
    onReconstruct: async () => {
        console.log("Reconstruct clicked; images:", state.images.length);
        disposeSplat();   // a splat of the old reconstruction would be out of date

        try {
            const result = await runSfM(state);
            console.log("Reconstruction result:", result.reconstruction);

            state.processedImages = result.images;
            state.features = result.features;
            state.matches = result.matches;
            state.reconstruction = result.reconstruction;

            state.keypoints = result.features.map(f => f.keypoints);

            displayReconstruction(state.reconstruction);
            saveReconstruction(state.reconstruction);
            saveKeypoints(state.keypoints);
            saveMatches(state.matches);
        } catch (error) {
            failStage(error.message);
            console.error("Reconstruction/display failed:", error);
        } finally {
            saveStatus(getStages());
        }
    }
};

const toolbar = initToolBar(state, actions);

// clicking a camera pyramid selects it; clicking empty space clears the selection
enableFrustumPicking(viewer, (index, event) => {
    if (index !== null) {
        selectCamera(index);
        return;
    }

    const point = findPoint(viewer, event);
    selectCamera(-1);
    selectPoint(point ?? -1);
});

// restore the last reconstruction, if one was saved
state.reconstruction = await loadReconstruction();
state.keypoints = await loadKeypoints();
state.matches = await loadMatches();
if (state.reconstruction) displayReconstruction(state.reconstruction);

// restore the status lines from the last run
setStages(loadStatus());

// the stats box, for whatever was restored
updateStats();

//const canvas = document.getElementById("canvas");
//const ctx = canvas.getContext("2d");

//canvas.width = window.innerWidth;
//canvas.height = window.innerHeight;

