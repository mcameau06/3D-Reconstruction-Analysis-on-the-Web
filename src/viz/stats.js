import { hud } from './hud.js';

const el = document.createElement("div");
el.id = "stats";
Object.assign(el.style, {
    padding: "6px 10px",
    font: "10px monospace",
    color: "#fff",
    background: "rgba(0, 0, 0, 0.6)",
    borderRadius: "4px",
    whiteSpace: "pre",
    display: "none",
    order: "1"   // under the status box, whatever the import order
});
hud.appendChild(el);

const whole = n => (n === null ? "-" : n.toLocaleString());
const fixed = (n, digits, unit = "") => (n === null ? "-" : `${n.toFixed(digits)}${unit}`);

// Shows the numbers from lib/stats.js, or hides the box when stats is null.
export function showStats(stats) {
    if (!stats) {
        el.style.display = "none";
        return;
    }

    const registered = stats.registeredCameras === null
        ? "-"
        : `${stats.registeredCameras} / ${stats.totalCameras}`;

    const rows = [
        ["Input images", whole(stats.inputImages)],
        ["Registered cameras", registered],
        ["3D points", whole(stats.points)],
        ["Total observations", whole(stats.observations)],
        ["Mean track length", fixed(stats.meanTrackLength, 2)],
        ["Mean reprojection error", fixed(stats.meanReprojectionError, 3, " px")],
        ["Detected features", whole(stats.detectedFeatures)]
    ];

    const width = Math.max(...rows.map(([label]) => label.length));
    el.textContent = rows.map(([label, value]) => `${label.padEnd(width)}  ${value}`).join("\n");
    el.style.display = "block";
}
