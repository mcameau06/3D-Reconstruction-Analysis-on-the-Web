import * as THREE from 'three';
import { createFrustums } from './frustums.js';
import { errorColor } from './errorColors.js';

// one material shared by every cloud, so the point size can change live
const pointMaterial = new THREE.PointsMaterial({
    size: 2,
    sizeAttenuation: false,
    vertexColors: true
});

export function setPointSize(size) {
    pointMaterial.size = size;
}

// Whether clouds are coloured by reprojection error (true) or by the colour of
// the photos (false). It applies to the cloud on screen and to later ones.
let errorHeatmap = false;

export function setErrorHeatmap(viewer, on) {
    errorHeatmap = on;
    if (viewer.cloud) applyColors(viewer.cloud);
}

// copies the colouring that is switched on into the cloud's colour attribute
function applyColors(cloud) {
    const colors = cloud.geometry.attributes.color;
    colors.array.set(errorHeatmap ? cloud.userData.heatColors : cloud.userData.photoColors);
    colors.needsUpdate = true;
}

function createPointCloud(points) {
    const positions = new Float32Array(points.length * 3);
    const photoColors = new Float32Array(points.length * 3);
    const heatColors = new Float32Array(points.length * 3);

    const color = new THREE.Color();

    points.forEach((point, i) => {
        positions.set(point.xyz, i * 3);

        // COLMAP colours are sRGB; Three.js vertex colours must be linear
        const [r, g, b] = point.color;
        color.setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
        photoColors.set(color.toArray(), i * 3);

        // the other colouring: by how far the point is from where its photos see it
        heatColors.set(errorColor(point.error, color).toArray(), i * 3);
    });

    const geometry = new THREE.BufferGeometry();

    geometry.setAttribute(
        "position",
        new THREE.BufferAttribute(positions, 3)
    );

    geometry.setAttribute(
        "color",
        new THREE.BufferAttribute(new Float32Array(points.length * 3), 3)
    );

    const cloud = new THREE.Points(geometry, pointMaterial);
    cloud.userData = { photoColors, heatColors };
    applyColors(cloud);
    return cloud;
}

function median(numbers) {
    return [...numbers].sort((a, b) => a - b)[Math.floor(numbers.length / 2)];
}

function fitReconstruction(viewer, model, { points, images }) {
    // 1. move the model so the cloud's median is at the origin (inside the group)
    const center = new THREE.Vector3(
        median(points.map(p => p.xyz[0])),
        median(points.map(p => p.xyz[1])),
        median(points.map(p => p.xyz[2]))
    );
    model.position.copy(center).negate();

    // 2. average camera "up" (COLMAP's y points down). R is row-major
    //    world-to-camera, so its second row is the camera's y axis in the world.
    const up = new THREE.Vector3();
    for (const { registered, R } of images) {
        if (registered) up.add(new THREE.Vector3(-R[3], -R[4], -R[5]));
    }
    if (up.lengthSq() > 0) {
        viewer.world.quaternion.setFromUnitVectors(up.normalize(), new THREE.Vector3(0, 1, 0));
    }

    // 3. scale so the median point is 3 units from the centre
    const spread = median(points.map(p => center.distanceTo(new THREE.Vector3(...p.xyz))));
    viewer.world.scale.setScalar(3 / spread);
    viewer.world.position.y = 1.5;

    viewer.controls.reset();
}

// replaces what is in the scene with a cloud and camera pyramids
export function showReconstruction(viewer, reconstruction) {
    const { camera, images, points } = reconstruction ?? {};

    if (!points?.length) {
        throw new Error("Reconstruction returned no points.");
    }

    if (viewer.model) {
        viewer.world.remove(viewer.model);
        viewer.model.traverse(object => object.geometry?.dispose());
    }

    const frustums = createFrustums(camera, images);
    const cloud = createPointCloud(points);
    const model = new THREE.Group();
    model.add(cloud, frustums);

    viewer.model = model;
    viewer.cloud = cloud;
    viewer.frustums = frustums;
    viewer.reconstruction = reconstruction;
    viewer.cameraPoints = null;   // belonged to the old model
    viewer.pickedPoint = null;    // same
    viewer.pointRays = null;      // same
    viewer.viewGraph = null;      // same
    viewer.world.add(model);
    fitReconstruction(viewer, model, reconstruction);

    // keep the pyramids a readable size whatever the scale is
    frustums.children.forEach(f => f.scale.multiplyScalar(0.3 / viewer.world.scale.x));
}
