import {Pane} from 'tweakpane';
import {loadExampleImages} from '../lib/examples.js';

function createFileControls(pane, state, actions) {
    const input = document.createElement("input");

    input.type = "file";
    input.accept = "image/*";
    input.multiple = true;
    
    const info = {
        count: `${state.images.length} images`
    };

    pane.addButton({
        title: "Select Images"
    }).on("click", () => {
        input.click();
    });

    const example = pane.addButton({
        title: "Load Example Images"
    });
    example.on("click", async () => {
        example.disabled = true;   // until they are all loaded
        try {
            state.images = await loadExampleImages((done, total) => {
                info.count = `loading ${done}/${total}`;
                counter.refresh();
            });
            console.log(`${state.images.length} example images loaded`);
            actions.onImagesChange();
        } catch (error) {
            console.error("Loading the example images failed:", error);
        } finally {
            info.count = `${state.images.length} images`;
            counter.refresh();
            example.disabled = false;
        }
    });

    const counter = pane.addBinding(info, "count", {
        label: "Selected",
        readonly: true
    });

    input.addEventListener("change", () => {
        state.images = Array.from(input.files); 
        console.log(`${state.images.length} images chosen`);

        info.count = `${state.images.length} images`;
        counter.refresh();
        actions.onImagesChange();
    });
}

function matchingMethodControls(pane, state) {

    const strategy = pane.addBinding(state, "matchingStrategy", {
        label: "Image Pairing Selection",
        options: {
            Exhaustive: "exhaustive",
            Sequential: "sequential"
        }
    });

    const sequentialFolder = pane.addFolder({
        title: "Sequential Settings"
    });

    sequentialFolder.addBinding(state, "window", {
        label: "Window Size",
        min: 1,
        max: 10,
        step: 1
    });

    sequentialFolder.addBinding(state, "loop", {
        label: "Connect End to Start"
    });

    sequentialFolder.hidden =
        state.matchingStrategy !== "sequential";

    strategy.on("change", (ev) => {
        sequentialFolder.hidden = ev.value !== "sequential";
    });
}

function imageMatchingControls(pane,state){
    /**
    need to have controls for selection of features 
    */

    const folder = pane.addFolder({
        title: "Image Matching Settings"
    });

    const matcherOptions = {
        sift: {
            "Brute Force (WebGPU)": "webgpu"
        },
        superpoint: {
            LightGlue: "lightglue"
        }
    };

    // a saved choice that no longer exists (ORB, ALIKED) goes back to the default
    if (!matcherOptions[state.featureExtractor]) {
        state.featureExtractor = "sift";
        state.featureMatcher = "webgpu";
    }
    // the same for a saved matcher the extractor no longer offers (Brute Force, FLANN)
    if (!Object.values(matcherOptions[state.featureExtractor]).includes(state.featureMatcher)) {
        state.featureMatcher = Object.values(matcherOptions[state.featureExtractor])[0];
    }

    const extractorBinding = folder.addBinding(state, "featureExtractor", {
        label: "Feature Extractor",
        options: {
            SIFT: "sift",
            SuperPoint: "superpoint"
        }
    });
     let matcherBinding = folder.addBinding(state, "featureMatcher", {
        label: "Feature Matcher",
        options: matcherOptions[state.featureExtractor]
    });

    extractorBinding.on("change", (event) => {
        const options = matcherOptions[event.value];

        matcherBinding.dispose();

        state.featureMatcher = Object.values(options)[0];

        matcherBinding = folder.addBinding(state, "featureMatcher", {
            label: "Feature Matcher",
            options: options
        });
    });
}


function reconstructButton(pane, state, onReconstruct) {
    const button = pane.addButton({
        title: "Run Reconstruction"
    });

    button.on("click", async () => {
        if (state.images.length < 2) return;

        button.disabled = true;

        try {
            await onReconstruct();
        } finally {
            button.disabled = false;
        }
    });
}

function cameraControls(pane, state, actions) {
    const folder = pane.addFolder({ title: "Cameras" });
    folder.hidden = true;   // nothing to pick until there is a reconstruction

    folder.addBinding(state, "showViewGraph", { label: "Show view graph" })
        .on("change", () => actions.onViewGraphChange());
    folder.addBinding(state, "graphType", {
        label: "Graph",
        options: {
            Covisibility: "covisibility",   // edges from shared 3D points
            View: "matching"                // edges from raw feature matches
        }
    }).on("change", () => actions.onViewGraphChange());
    let binding = null;

    return {
        // rebuilds the dropdown for a new set of camera poses
        setCameras(images) {
            binding?.dispose();

            const options = { None: -1 };
            images.forEach((image, index) => {
                if (image.registered) options[`${index}: ${image.name}`] = index;
            });

            binding = folder.addBinding(state, "selectedCamera", {
                label: "Show points of",
                options
            });
            binding.on("change", event => actions.onCameraSelect(event.value));
            folder.hidden = false;
        },

        // shows state.selectedCamera in the dropdown (e.g. after a click in the scene)
        refresh() {
            binding?.refresh();
        }
    };
}

function splatControls(pane, state, actions) {
    const folder = pane.addFolder({ title: "Gaussian Splat" });
    folder.hidden = true;   // nothing to train from until there is a reconstruction

    const view = folder.addBinding(state, "view", {
        label: "View",
        options: {
            "Point cloud": "sfm",
            "Gaussian splat": "splat"
        }
    });
    view.on("change", event => actions.onViewChange(event.value));

    const button = folder.addButton({ title: "Train Splat" });
    button.on("click", async () => {
        button.disabled = true;   // until the training is over
        try {
            await actions.onTrainSplat();
        } finally {
            button.disabled = false;
        }
    });

    return {
        show() { folder.hidden = false; },
        refresh() { view.refresh(); }   // after the view changed in code
    };
}

export default function initToolBar(state,actions){

   const pane = new Pane();
   pane.element.parentElement.style.zIndex = "15";   // above the splat canvas (1) and the status boxes (10)
   createFileControls(pane,state,actions);
   matchingMethodControls(pane,state);
   imageMatchingControls(pane,state);
   reconstructButton(pane, state, actions.onReconstruct);
   pane.addBinding(state, "showStats", { label: "Show stats" })
       .on("change", () => actions.onStatsToggle());
   pane.addBinding(state, "showErrorHeatmap", { label: "Error heatmap" })
       .on("change", () => actions.onHeatmapToggle());
   const cameras = cameraControls(pane, state, actions);
   const splat = splatControls(pane, state, actions);

   // any binding changing (including ones inside folders) saves the settings
   pane.on("change", actions.onSettingsChange);

   pane.addButton({ title: "Clear Saved Data" }).on("click", actions.onClearSaved);

   return {
       setCameras(images) {
           cameras.setCameras(images);
           splat.show();
       },
       refresh() {
           cameras.refresh();
           splat.refresh();
       }
   };



}

