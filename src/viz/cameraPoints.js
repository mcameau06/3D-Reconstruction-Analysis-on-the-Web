import * as THREE from 'three';
import { highlightFrustum } from './frustums.js';

// drawn on top of the main cloud so they are never hidden behind other points
const material = new THREE.PointsMaterial({
    color: 0xff3366,
    size: 5,
    sizeAttenuation: false,
    depthTest: false
});

// The points seen by one camera: those whose feature track includes that image.
// A track is a list of [image index, keypoint index] pairs.
export function createCameraPoints(points, imageIndex) {
    const positions = points
        .filter(point => point.track.some(([image]) => image === imageIndex))
        .flatMap(point => point.xyz);

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));

    const cloud = new THREE.Points(geometry, material);
    cloud.renderOrder = 1;
    return cloud;
}

// highlights the points seen by one camera (imageIndex), or clears the
// highlight when imageIndex is null. Returns how many points it shows.
export function showCameraPoints(viewer, imageIndex) {
    highlightFrustum(viewer.frustums, imageIndex);   // the selected pyramid glows

    if (viewer.cameraPoints) {
        viewer.model.remove(viewer.cameraPoints);
        viewer.cameraPoints.geometry.dispose();
        viewer.cameraPoints = null;
    }
    if (imageIndex === null || !viewer.model) return 0;

    viewer.cameraPoints = createCameraPoints(viewer.reconstruction.points, imageIndex);
    viewer.model.add(viewer.cameraPoints);   // inside the model, so it shares its transform
    return viewer.cameraPoints.geometry.attributes.position.count;
}
