// Turns an SfM reconstruction into the inputs Splat.js trains from:
//   cameras     one per registered photo, world-to-camera (COLMAP's own convention)
//   seedPoints  the sparse cloud, with colours in 0..1
//   files       the photos Splat.js loads (it matches them to cameras by file name)
// These use the reconstruction's own coordinates, not the scaled and rotated ones of the 3D view.
export function toSplatInputs(reconstruction, processedImages) {
    const { camera, images, points } = reconstruction;
    const registered = images.filter(image => image.registered);
    const names = new Set(registered.map(image => image.name));

    return {
        cameras: registered.map(image => ({
            name: image.name,
            R: Array.from(image.R),
            t: Array.from(image.t),
            fx: camera.focal,
            fy: camera.focal,
            cx: camera.cx,
            cy: camera.cy,
            w: camera.width,
            h: camera.height
        })),
        seedPoints: points.map(point => ({
            X: Array.from(point.xyz),
            rgb: Array.from(point.color, c => c / 255)
        })),
        // only the photos that have a camera
        files: processedImages
            .filter(image => names.has(image.name))
            .map(image => new File([image.data], image.name, { type: "image/jpeg" }))
    };
}

// Trains a Gaussian splat from the reconstruction and draws it on `canvas`.
// The SfM step is skipped: the cameras and points we already have are used.
//   onStage(event)    { stage, done, total, detail } while loading and seeding
//   onMetrics(event)  { iter, splats, itersPerSec, psnrTrain, psnrHold } while training
//   onDone()          once, when training has run all its iterations
// Returns the session: session.pause(), session.start() and session.dispose() control it.
export async function trainSplat(reconstruction, processedImages, canvas, { onStage, onMetrics, onDone, maxIters = 10000, trainMaxDim = 800 } = {}) {
    // loaded only now, so the splat code is not part of the page until it is needed
    const { createSession } = await import("splat.js");
    const { cameras, seedPoints, files } = toSplatInputs(reconstruction, processedImages);

    const session = createSession({ maxIters, frames: { trainMaxDim } });
    if (onStage) session.on("stage", onStage);
    if (onMetrics) session.on("metrics", onMetrics);
    if (onDone) session.on("event", event => { if (event.kind === "train-complete") onDone(); });

    try {
        await session.load(files);
        session.useKnownCameras(cameras, { points: seedPoints });
        await session.seed();

        // draw at the size of the training photos; css scales the canvas to the window
        const { w, h } = session.trainer.camMeta[0];
        canvas.width = w;
        canvas.height = h;

        session.view.attach(canvas);
        session.view.lookThrough(0);
        session.start();
    } catch (error) {
        session.dispose();
        throw error;
    }

    return session;
}
