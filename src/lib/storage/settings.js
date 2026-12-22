// Small settings live in localStorage (strings only, read instantly).
// Bump VERSION if the saved format changes, so old saves are ignored.
const VERSION = 1;
const KEY = `reconstruction-viz:v${VERSION}:settings`;

const SETTING_KEYS = [
    "featureExtractor",
    "featureMatcher",
    "matchingStrategy",
    "window",
    "loop",
    "showStats",
    "showErrorHeatmap"
];

// returns the saved settings, or {} if there are none or reading fails
export function loadSettings() {
    try {
        const saved = JSON.parse(localStorage.getItem(KEY)) ?? {};
        return Object.fromEntries(
            SETTING_KEYS.filter(key => key in saved).map(key => [key, saved[key]])
        );
    } catch {
        return {};
    }
}

// saves only the setting fields of `state`
export function saveSettings(state) {
    try {
        const settings = Object.fromEntries(SETTING_KEYS.map(key => [key, state[key]]));
        localStorage.setItem(KEY, JSON.stringify(settings));
    } catch {
        // storage blocked or full: keep working without saving
    }
}

export function clearSettings() {
    try {
        localStorage.removeItem(KEY);
    } catch {
        // storage blocked: nothing to clear
    }
}
