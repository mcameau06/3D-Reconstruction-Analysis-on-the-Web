# 3D Reconstruction Analysis

A browser-based playground for exploring, visualizing, and analyzing Structure-from-Motion (SfM) reconstructions and 3D Gaussian splatting.

The application reconstructs a scene from overlapping photographs, provides interactive tools for investigating the quality of the reconstruction, and uses the recovered camera poses and sparse point cloud to train a Gaussian splat. All reconstruction and training take place on the client, using WebAssembly and WebGPU. No Python backend is required.

## Getting started

The project is configured for [GitHub Pages](https://mcameau06.github.io/3D-Reconstruction-Analysis/).

To run it locally, use Node.js 22 or a compatible newer version:

```bash
git clone https://github.com/mcameau06/3D-Reconstruction-Analysis.git
cd 3D-Reconstruction-Analysis
npm ci
npm run dev
```

Open the local URL printed by Vite. Use a modern browser with WebGPU support (for example, Chrome or Edge on a compatible device).

### Usage

1. Click **Load Example Images** to load the included six-image Buddha scene, or click **Select Images** to upload your own photographs.
2. Choose **SIFT + WebGPU** or **SuperPoint + LightGlue** under Image Matching Settings.
3. Choose an image pairing strategy:
   - **Sequential:** match neighboring images within a configurable window. Optionally connect the end of the sequence to the start.
   - **Exhaustive:** match every possible image pair.
4. Click **Run Reconstruction** to estimate camera poses and reconstruct a sparse point cloud.
5. Explore the reconstruction with the analysis controls below.
6. Open **Gaussian Splat** and click **Train Splat** to generate a photorealistic representation from the reconstruction. Switch between the point cloud and splat using the View selector.

For custom captures, use overlapping photographs of a static scene taken from different viewpoints, with consistent image dimensions. Sequential pairing works best when photos are ordered by capture position; exhaustive pairing is useful for unordered collections but requires more computation.

## Features

### Structure from Motion

- SIFT feature extraction and GPU-accelerated descriptor matching.
- SuperPoint feature extraction and batched LightGlue matching with ONNX Runtime Web.
- Configurable sequential and exhaustive image pairing.
- Camera pose estimation and sparse reconstruction using COLMAP-WASM.
- Interactive sparse point cloud and registered camera frustums.

### Reconstruction error analysis

| Visualization | Description |
| --- | --- |
| **Camera selection** | Click a camera to isolate the reconstructed points observed by that camera. |
| **View graph** | Explore the selected camera's connections using either raw feature matches or shared reconstructed 3D points (covisibility). |
| **Camera connection gallery** | Inspect pairs of photographs, corresponding keypoints, match counts, pose-consistent inliers and outliers, inlier ratios, and shared 3D points. |
| **Reprojection error heatmap** | Color the sparse point cloud by each point's reported reprojection error. |
| **Point picking** | Select an individual 3D point to visualize its observing cameras, observation rays, image-space keypoints, and reprojection error. |
| **Statistics panel** | Inspect input image and detected feature counts, registered cameras, reconstructed points, observations, mean track length, and mean per-point reprojection error. |

The pairwise inlier classification uses Sampson error evaluated against the fundamental matrix derived from the recovered camera poses, rather than the original RANSAC inlier mask. A low reprojection error indicates consistency with the observed features, but does not alone guarantee accurate 3D geometry.

### Gaussian splatting

- Train a Gaussian splat using Splat.js and the existing SfM camera poses and sparse points, without solving SfM again.
- Monitor training iteration count, Gaussian count, training speed, and training PSNR.
- Orbit, pan, and zoom the trained scene, or inspect it from a registered camera viewpoint.
- Switch between the sparse SfM visualization and the Gaussian splat.

Training PSNR measures agreement with training images; it does not establish novel-view quality on unseen images.

### Local persistence

Input images, settings, sparse reconstruction, keypoints, matches, and progress information are saved in browser storage so the SfM results can be restored after a refresh. Gaussian splats are trained in the current session and are not persisted. Use **Clear Saved Data** to reset the application.

## Reconstruction pipeline

```mermaid
flowchart TD
    A[Input photographs] --> B[Image preparation]
    B --> C[Feature extraction and matching]
    C --> D[COLMAP-WASM reconstruction]
    D --> E[Registered cameras and sparse 3D points]
    E --> F[Interactive SfM analysis]
    E --> G[Gaussian splat training]
    B --> G
    G --> H[Gaussian splat viewer]
```

## Project structure

```text
src/
  main.js               Application state and pipeline orchestration
  lib/                  Feature extraction, matching, geometry and reconstruction utilities
    lightglue.js        Batched SuperPoint + LightGlue inference
    inlierRatio.js      Pairwise epipolar consistency
    viewGraph.js        View graph (matching and covisibility edges)
    stats.js            Reconstruction statistics
    splat.js            Gaussian splat training integration
    storage/            Local persistence
  viz/                  Three.js scene, toolbar, galleries and visualizations
public/
  buddha_mini6/          Example photographs
  models/               ONNX inference assets
```

## Technology

- [Three.js](https://threejs.org/) — interactive 3D visualization
- [COLMAP-WASM](https://www.npmjs.com/package/colmap-wasm) — browser-based SfM reconstruction
- [LightGlue-ONNX](https://github.com/fabio-sim/LightGlue-ONNX) and [ONNX Runtime Web](https://onnxruntime.ai/docs/tutorials/web/) — learned feature matching
- [Splat.js](https://github.com/arrival-space/splat.js) — WebGPU Gaussian splat training and rendering
- [Tweakpane](https://tweakpane.github.io/docs/) — interactive controls
- [IndexedDB / idb-keyval](https://github.com/jakearchibald/idb-keyval) — browser storage
- [Vite](https://vite.dev/) — development and build tooling

## Build

```bash
npm run build
npm run preview
```

The GitHub Actions deployment workflow builds the static application for GitHub Pages.

## Notes

- Reconstruction assumes a shared camera model and equal image dimensions after preprocessing.
- Runtime and memory usage depend on the number and resolution of images, pairing strategy, and available GPU resources.
- The currently implemented SIFT matching backend is WebGPU; the Brute Force and FLANN toolbar choices are not separate implemented backends.
- The included Buddha photographs are located in `public/buddha_mini6/`. Dataset attribution and redistribution terms should be confirmed before reuse.
