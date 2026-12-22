// Summary numbers for the current photos and reconstruction.
//   imageCount      how many input photos are chosen
//   reconstruction  { images, points } from the reconstruction, or null
//   keypoints       per photo, a Float32Array with 6 numbers per detected feature
// Anything that needs a reconstruction is null when there is none.
export function computeStats({ imageCount, reconstruction, keypoints }) {
    const stats = {
        inputImages: imageCount,
        detectedFeatures: keypoints.reduce((sum, k) => sum + k.length / 6, 0),
        registeredCameras: null,
        totalCameras: null,
        points: null,
        observations: null,
        meanTrackLength: null,
        meanReprojectionError: null
    };

    if (!reconstruction) return stats;

    const { images, points } = reconstruction;
    let observations = 0;
    let errorSum = 0;
    for (const point of points) {
        observations += point.track.length;   // how many photos saw this point
        errorSum += point.error;
    }

    stats.registeredCameras = images.filter(image => image.registered).length;
    stats.totalCameras = images.length;
    stats.points = points.length;
    stats.observations = observations;
    stats.meanTrackLength = points.length ? observations / points.length : null;
    stats.meanReprojectionError = points.length ? errorSum / points.length : null;
    return stats;
}
