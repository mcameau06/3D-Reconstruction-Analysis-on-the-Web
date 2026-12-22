// The raw feature matches are saved so the gallery can draw them after a
// refresh. They are index arrays, so they are small compared with the descriptors.
import { get, set, del } from "idb-keyval";

// Bump VERSION if the saved format changes, so old saves are ignored.
const VERSION = 1;
const KEY = `reconstruction-viz:v${VERSION}:matches`;

// returns the saved matches, or null if there are none or reading fails
export async function loadMatches() {
    try {
        return (await get(KEY)) ?? null;
    } catch {
        return null;
    }
}

export async function saveMatches(matches) {
    try {
        await set(KEY, matches);
    } catch {
        // storage blocked or full: keep working without saving
    }
}

export async function clearMatches() {
    try {
        await del(KEY);
    } catch {
        // storage blocked: nothing to clear
    }
}
