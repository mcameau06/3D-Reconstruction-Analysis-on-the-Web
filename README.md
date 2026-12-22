
# 3D Reconstruction Analysis


An interactive, browser-based application for visualizing and analyzing 3D reconstructions from images. The application uses GLOMAP for global Structure-from-Motion (SfM) and provides tools for investigating feature correspondences, camera connectivity, sparse geometry, and reprojection errors.

Users can also train and visualize 3D Gaussian splats using the reconstructed camera poses and sparse point cloud. The entire pipeline runs client-side using WebAssembly and WebGPU, without requiring a backend server.

## Features

### Structure from Motion
- SIFT and SuperPoint are used for feature extraction
- WebGPU-accelerated SIFT and LightGlue feature matching
- Sequential and exhaustive image pairing
- Camera pose estimation and sparse point cloud reconstruction

### Reconstruction Analysis
- Interactive point cloud and camera visualization
- View and Covisibility graphs
- Epipolar inlier and outlier analysis
- Reprojection error heatmaps
- Reconstruction statistics

### Gaussian Splatting
- Browser-based Gaussian splat training using splat.js using colmap determined
  camera poses and sparse points

## Pipeline

```mermaid
flowchart TD
    A[Input Images] --> B[Feature Extraction]
    B --> C[Feature Matching]
    C --> D[GLOMAP - Global SfM]
    D --> E[Camera Poses and Sparse Point Cloud]
    E --> F[Reconstruction Error Analysis]
    E --> G[3D Gaussian Splat Training]
    G --> H[Gaussian Splat Visualization]
```

## Getting Started

### Installation

```bash
git clone https://github.com/mcameau06/3D-Reconstruction-Analysis-on-the-Web.git
cd 3D-Reconstruction-Analysis-on-the-Web
npm install
npm run dev
```

A browser with WebGPU support is required.

### Usage

1. Upload a collection of overlapping images or load the included example images.
2. Select a feature extraction and matching method.
3. Configure the image pairing strategy.
4. Run the reconstruction.
5. Explore the reconstruction using the interactive analysis tools.
6. Optionally train a Gaussian splat from the reconstruction.

## Built With

- [Three.js](https://threejs.org/) — 3D visualization
- [COLMAP-WASM](https://www.npmjs.com/package/colmap-wasm)
- [LightGlue-ONNX](https://github.com/fabio-sim/LightGlue-ONNX) 
- [Splat.js](https://github.com/arrival-space/splat.js) — Gaussian splat training and rendering




## Notes

- The included Buddha photographs in `public/buddha_mini6/` are from Simone Gasparini, Fabien Castan, & Yann Lanthony. (2017). Buddha Dataset (Version 1.0) [Data set]. Zenodo. http://doi.org/10.5281/zenodo.1203283.
