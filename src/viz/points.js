import * as THREE from 'three';

// how close (in screen pixels) a click must be to a point to pick it
const PICK_RADIUS = 6;

// the dot that marks the picked point, drawn on top of the cloud
const markerMaterial = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 14,
    sizeAttenuation: false,
    depthTest: false
});

// the lines from the point to its cameras: the view graph's style, drawn on top
const rayMaterial = new THREE.LineBasicMaterial({
    color: 0x66ddff,
    depthTest: false,
    transparent: true
});

// The index of the point under a click, or null. Of the points within
// PICK_RADIUS pixels of the click, it takes the one nearest the camera,
// which is the one that is actually visible.
export function findPoint(viewer, event) {
    if (!viewer.cloud) return null;

    const rect = viewer.renderer.domElement.getBoundingClientRect();
    const clickX = event.clientX - rect.left;
    const clickY = event.clientY - rect.top;

    viewer.world.updateMatrixWorld(true);

    const positions = viewer.cloud.geometry.attributes.position;
    const spot = new THREE.Vector3();
    let best = null;
    let bestDepth = Infinity;

    for (let i = 0; i < positions.count; i++) {
        spot.fromBufferAttribute(positions, i)
            .applyMatrix4(viewer.cloud.matrixWorld)
            .project(viewer.camera);
        if (spot.z > 1) continue;   // behind the camera

        const x = (spot.x + 1) / 2 * rect.width;
        const y = (1 - spot.y) / 2 * rect.height;

        if (Math.hypot(x - clickX, y - clickY) < PICK_RADIUS && spot.z < bestDepth) {
            best = i;
            bestDepth = spot.z;
        }
    }

    return best;
}

// Marks one point of the reconstruction and draws a line from it to each
// camera that saw it, or clears both when point is null.
export function showPoint(viewer, point) {
    for (const name of ["pickedPoint", "pointRays"]) {
        if (!viewer[name]) continue;
        viewer.model.remove(viewer[name]);
        viewer[name].geometry.dispose();
        viewer[name] = null;
    }
    if (!point || !viewer.model) return;

    const marker = new THREE.BufferGeometry();
    marker.setAttribute("position", new THREE.Float32BufferAttribute(point.xyz, 3));
    viewer.pickedPoint = new THREE.Points(marker, markerMaterial);
    viewer.pickedPoint.renderOrder = 2;

    // a pyramid's position is its camera's position
    const position = new Map(
        viewer.frustums.children.map(f => [f.userData.imageIndex, f.position])
    );
    const cameras = new Set(point.track.map(([image]) => image));
    const lines = [];

    for (const image of cameras) {
        const camera = position.get(image);
        if (camera) lines.push(...point.xyz, ...camera.toArray());
    }

    const rays = new THREE.BufferGeometry();
    rays.setAttribute("position", new THREE.Float32BufferAttribute(lines, 3));
    viewer.pointRays = new THREE.LineSegments(rays, rayMaterial);
    viewer.pointRays.renderOrder = 1;

    // inside the model, so they share its transform
    viewer.model.add(viewer.pickedPoint, viewer.pointRays);
}
