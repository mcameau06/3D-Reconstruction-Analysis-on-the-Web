// The reconstruction (camera, poses, points) goes in IndexedDB.
// Features and matches are not saved: they are huge and can be recomputed.
import { get, set, del } from "idb-keyval";

// Bump VERSION if the saved format changes, so old saves are ignored.
const VERSION = 1;
const KEY = `reconstruction-viz:v${VERSION}:reconstruction`;

// returns the saved reconstruction, or null if there is none or reading fails
export async function loadReconstruction() {
    try {
        return (await get(KEY)) ?? null;
    } catch {
        return null;
    }
}

export async function saveReconstruction(reconstruction) {
    try {
        await set(KEY, reconstruction);
    } catch {
        // storage blocked or full: keep working without saving
    }
}

export async function clearReconstruction() {
    try {
        await del(KEY);
    } catch {
        // storage blocked: nothing to clear
    }
}
