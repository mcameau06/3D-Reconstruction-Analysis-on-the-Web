// The canvas the trained Gaussian splat is drawn on. Splat.js renders with WebGPU
// and the 3D view uses WebGL, so they cannot share a canvas: this one is laid over
// the 3D view and shown or hidden to switch between them.
export const splatCanvas = document.createElement("canvas");

Object.assign(splatCanvas.style, {
    position: "fixed",
    inset: "0",
    width: "100%",
    height: "100%",
    objectFit: "contain",   // keep the photo's shape, whatever the window's
    background: "#000",
    zIndex: "1",            // above the 3D view, below the status boxes and the gallery
    display: "none"
});

document.body.appendChild(splatCanvas);

// view is "sfm" (point cloud and cameras) or "splat"
export function showView(view) {
    splatCanvas.style.display = view === "splat" ? "block" : "none";
}
