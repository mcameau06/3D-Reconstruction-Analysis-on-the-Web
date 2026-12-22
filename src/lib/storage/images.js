// Image files are too big for localStorage, so they go in IndexedDB.
// idb-keyval can store File objects directly.
import { get, set, del } from "idb-keyval";

// Bump VERSION if the saved format changes, so old saves are ignored.
const VERSION = 1;
const KEY = `reconstruction-viz:v${VERSION}:images`;

// returns the saved files, or [] if there are none or reading fails
export async function loadImages() {
    try {
        return (await get(KEY)) ?? [];
    } catch {
        return [];
    }
}

export async function saveImages(files) {
    try {
        await set(KEY, files);
    } catch {
        // storage blocked or full: keep working without saving
    }
}

export async function clearImages() {
    try {
        await del(KEY);
    } catch {
        // storage blocked: nothing to clear
    }
}
