// The status lines are small, so they go in localStorage.
// Bump VERSION if the saved format changes, so old saves are ignored.
const VERSION = 1;
const KEY = `reconstruction-viz:v${VERSION}:status`;

// returns the saved lines as [{ name, text }], or [] if none or reading fails
export function loadStatus() {
    try {
        return JSON.parse(localStorage.getItem(KEY)) ?? [];
    } catch {
        return [];
    }
}

export function saveStatus(lines) {
    try {
        localStorage.setItem(KEY, JSON.stringify(lines));
    } catch {
        // storage blocked or full: keep working without saving
    }
}

export function clearSavedStatus() {
    try {
        localStorage.removeItem(KEY);
    } catch {
        // storage blocked: nothing to clear
    }
}
