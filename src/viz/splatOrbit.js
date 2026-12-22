// Mouse control for the splat view: drag to orbit, shift-drag or right-drag to pan,
// wheel to zoom. Splat.js renders from any pose it is given and has no controls of
// its own, so this keeps a camera pose and hands it over after every change.
//
// A pose is a position (eye) and three axes in world coordinates: right, down and
// forward, the same axes COLMAP uses. Orbiting turns the whole camera, position and
// axes together, about a fixed pivot (the middle of the scene), so the view never
// jumps when the first drag starts.

const ROTATE_SPEED = 0.005;   // radians per pixel
const PAN_SPEED = 0.002;      // of the distance to the pivot, per pixel
const ZOOM_SPEED = 0.001;     // per wheel unit
const MIN_DISTANCE = 1e-3;    // of the starting distance: do not fly through the pivot

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const normalize = a => scale(a, 1 / Math.hypot(...a));

// v turned by `angle` about the unit vector `axis` (Rodrigues' formula)
function rotate(v, axis, angle) {
    const c = Math.cos(angle), s = Math.sin(angle);
    return add(add(scale(v, c), scale(cross(axis, v), s)), scale(axis, dot(axis, v) * (1 - c)));
}

function median(numbers) {
    return [...numbers].sort((a, b) => a - b)[Math.floor(numbers.length / 2)];
}

// The middle of the cloud, and which way is up: the average of the cameras' "up"
// (COLMAP's y points down, and R is world-to-camera, so row 1 is the camera's y axis).
export function sceneCenterAndUp({ points, images }) {
    const pivot = [0, 1, 2].map(k => median(points.map(p => p.xyz[k])));

    let up = [0, 0, 0];
    for (const { registered, R } of images) {
        if (registered) up = add(up, [-R[3], -R[4], -R[5]]);
    }
    return { pivot, up: Math.hypot(...up) > 0 ? normalize(up) : [0, 1, 0] };
}

export function createOrbit(canvas) {
    let session = null;
    let pivot = [0, 0, 0], up = [0, 1, 0];
    let eye = null, right = null, down = null, forward = null;   // null until there is a camera
    let startDistance = 1;

    // sends the current pose to the renderer, with the training camera's lens
    function apply() {
        if (!session || !eye) return;

        const { f, fy, cx, cy, w, h } = session.trainer.camMeta[0];
        const R = [...right, ...down, ...forward];
        const t = [right, down, forward].map(axis => -dot(axis, eye));   // t = -R * eye
        session.view.setCamera({ R, t, f, fy, cx, cy, w, h });
    }

    // turns the camera about the pivot: its position and its axes together
    function orbit(axis, angle) {
        eye = add(pivot, rotate(sub(eye, pivot), axis, angle));
        right = normalize(rotate(right, axis, angle));
        down = normalize(rotate(down, axis, angle));
        forward = normalize(rotate(forward, axis, angle));
    }

    // dragging right moves the scene right, so the camera goes left: the angles are negative
    function drag(dx, dy, panning) {
        if (panning) {
            const step = Math.hypot(...sub(eye, pivot)) * PAN_SPEED;
            const shift = add(scale(right, -dx * step), scale(down, -dy * step));
            eye = add(eye, shift);
            pivot = add(pivot, shift);
        } else {
            orbit(up, -dx * ROTATE_SPEED);        // about the scene's up
            orbit(right, -dy * ROTATE_SPEED);     // about the camera's right
        }
        apply();
    }

    function zoom(delta) {
        const offset = sub(eye, pivot);
        const distance = Math.max(Math.hypot(...offset) * Math.exp(delta * ZOOM_SPEED), startDistance * MIN_DISTANCE);
        eye = add(pivot, scale(normalize(offset), distance));
        apply();
    }

    let last = null;   // where the pointer was at the last move, while a button is down
    let panning = false;

    canvas.addEventListener("pointerdown", event => {
        if (!eye) return;
        last = [event.clientX, event.clientY];
        panning = event.shiftKey || event.button === 2;
        canvas.setPointerCapture?.(event.pointerId);
    });
    canvas.addEventListener("pointermove", event => {
        if (!last || !eye) return;
        drag(event.clientX - last[0], event.clientY - last[1], panning);
        last = [event.clientX, event.clientY];
    });
    const release = () => { last = null; };
    canvas.addEventListener("pointerup", release);
    canvas.addEventListener("pointercancel", release);
    canvas.addEventListener("contextmenu", event => event.preventDefault());   // right-drag pans
    canvas.addEventListener("wheel", event => {
        if (!eye) return;
        event.preventDefault();
        zoom(event.deltaY);
    }, { passive: false });

    return {
        // begin controlling a session; the scene decides the pivot and which way is up
        start(newSession, reconstruction) {
            session = newSession;
            ({ pivot, up } = sceneCenterAndUp(reconstruction));
            eye = null;
        },

        // continue from a training camera's pose (what Session.view.lookThrough shows)
        lookLike({ R, t }) {
            right = [R[0], R[1], R[2]];
            down = [R[3], R[4], R[5]];
            forward = [R[6], R[7], R[8]];
            eye = [0, 1, 2].map(k => -(R[k] * t[0] + R[3 + k] * t[1] + R[6 + k] * t[2]));   // -R^T t
            startDistance = Math.max(Math.hypot(...sub(eye, pivot)), 1e-9);
        },

        stop() {
            session = null;
            eye = null;
        }
    };
}
