import { clearSettings } from "./settings.js";
import { clearImages } from "./images.js";
import { clearReconstruction } from "./reconstruction.js";
import { clearSavedStatus } from "./status.js";
import { clearKeypoints } from "./keypoints.js";
import { clearMatches } from "./matches.js";

export { loadSettings, saveSettings } from "./settings.js";
export { loadImages, saveImages } from "./images.js";
export { loadReconstruction, saveReconstruction } from "./reconstruction.js";
export { loadStatus, saveStatus } from "./status.js";
export { loadKeypoints, saveKeypoints } from "./keypoints.js";
export { loadMatches, saveMatches } from "./matches.js";

// removes everything this app has saved
export async function clearAll() {
    clearSettings();
    clearSavedStatus();
    await Promise.all([clearImages(), clearReconstruction(), clearKeypoints(), clearMatches()]);
}
