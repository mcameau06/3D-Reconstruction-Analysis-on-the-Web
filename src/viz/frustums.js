import * as THREE from 'three';

const material = new THREE.LineBasicMaterial({ color: 0xffaa00 });

// how a pyramid looks when it is the selected camera
const selectedMaterial = new THREE.LineBasicMaterial({ color: 0xff3366 });
const glowMaterial = new THREE.MeshBasicMaterial({
    color: 0xff3366,
    transparent: true,
    opacity: 0.35,
    blending: THREE.AdditiveBlending,   // overlapping faces add up to a glow
    depthWrite: false,
    side: THREE.DoubleSide
});

// One pyramid per registered camera, placed where the photo was taken.
// `camera` has width, height and focal; `images` have registered, R and t.
export function createFrustums({ width, height, focal }, images) {
    // One pyramid in camera coordinates: tip at the origin, base one unit ahead
    const x = width / 2 / focal;
    const y = height / 2 / focal;
    const tip = [0, 0, 0];
    const a = [-x, -y, 1], b = [x, -y, 1], c = [x, y, 1], d = [-x, y, 1];

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(
        [tip, a, tip, b, tip, c, tip, d, a, b, b, c, c, d, d, a].flat(), 3));

    // the same pyramid as filled faces, used for the glow
    const faces = new THREE.BufferGeometry();
    faces.setAttribute("position", new THREE.Float32BufferAttribute(
        [tip, a, b, tip, b, c, tip, c, d, tip, d, a, a, c, b, a, d, c].flat(), 3));

    const frustums = new THREE.Group();

    for (const [index, { registered, R, t }] of images.entries()) {
        if (!registered) continue;

        // COLMAP gives world-to-camera; invert it to place the camera in the world
        const pose = new THREE.Matrix4().set(
            R[0], R[1], R[2], t[0],
            R[3], R[4], R[5], t[1],
            R[6], R[7], R[8], t[2],
            0, 0, 0, 1
        ).invert();

        const frustum = new THREE.LineSegments(geometry, material);
        pose.decompose(frustum.position, frustum.quaternion, frustum.scale);
        frustum.userData.imageIndex = index;   // which photo this pyramid is

        // hidden until this camera is selected
        const glow = new THREE.Mesh(faces, glowMaterial);
        glow.visible = false;
        frustum.add(glow);
        frustum.userData.glow = glow;
        frustums.add(frustum);
    }

    return frustums;
}

// Makes one pyramid glow and puts the others back to normal.
// Pass null to clear the highlight.
export function highlightFrustum(frustums, imageIndex) {
    if (!frustums) return;

    for (const frustum of frustums.children) {
        const selected = frustum.userData.imageIndex === imageIndex;
        frustum.material = selected ? selectedMaterial : material;
        frustum.userData.glow.visible = selected;
    }
}

// how close (in screen pixels) a click must be to a pyramid to pick it
const PICK_RADIUS = 30;

// Calls onPick(imageIndex, event) when a pyramid is clicked, or onPick(null, event)
// when anything else is clicked. A drag only orbits the view and picks nothing.
export function enableFrustumPicking(viewer, onPick) {
    const canvas = viewer.renderer.domElement;
    let down = null;

    canvas.addEventListener("pointerdown", event => {
        down = [event.clientX, event.clientY];
    });

    canvas.addEventListener("pointerup", event => {
        if (!down) return;
        const moved = Math.hypot(event.clientX - down[0], event.clientY - down[1]);
        down = null;
        if (moved < 4) onPick(findFrustum(viewer, event), event);
    });
}

// the image index of the pyramid closest to the click on screen, or null
function findFrustum(viewer, event) {
    if (!viewer.frustums) return null;

    const rect = viewer.renderer.domElement.getBoundingClientRect();
    const clickX = event.clientX - rect.left;
    const clickY = event.clientY - rect.top;

    viewer.world.updateMatrixWorld(true);

    let best = null;
    let bestDistance = PICK_RADIUS;

    for (const frustum of viewer.frustums.children) {
        // the middle of the pyramid, projected onto the screen
        const spot = frustum.localToWorld(new THREE.Vector3(0, 0, 0.5)).project(viewer.camera);
        if (spot.z > 1) continue;   // behind the camera

        const x = (spot.x + 1) / 2 * rect.width;
        const y = (1 - spot.y) / 2 * rect.height;
        const distance = Math.hypot(x - clickX, y - clickY);

        if (distance < bestDistance) {
            best = frustum;
            bestDistance = distance;
        }
    }

    return best ? best.userData.imageIndex : null;
}
