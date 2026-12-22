// A panel docked at the bottom of the screen: one card per connected camera,
// each showing the two photos side by side with a line for every matching
// keypoint. Clicking a card opens the same view larger in a pop-up.

const CARD_WIDTH = 220;        // css pixels
const CARD_MAX_LINES = 100;    // matches drawn per card
const POPUP_MAX_LINES = 5000;   // matches drawn in the pop-up
const CROP_HALF = 40;          // a point card shows 80 x 80 photo pixels around the point
const POINT_COLOR = "#ffd60a";   // the ring around the picked point in its photos

const INLIER_COLOR = "#30d158";    // matches that agree with the camera poses
const OUTLIER_COLOR = "#ff453a";   // matches that do not
const UNKNOWN_COLOR = "#0a84ff";   // when it cannot be told

const style = document.createElement("style");
style.textContent = `
#gallery, #g-popup {
    --text: #1d1d1f; --muted: #6e6e73; --line: #d2d2d7;
    --surface: #ffffff; --card: #f5f5f7; --accent: #0071e3;
    font: 13px -apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", system-ui, sans-serif;
    color: var(--text);
}
.g-mono { font-family: ui-monospace, "SF Mono", Menlo, monospace; }

#gallery {
    position: fixed; left: 12px; right: 12px; bottom: 12px; z-index: 10;
    display: none; flex-direction: column;
    background: var(--surface); border: 1px solid var(--line); border-radius: 0;
    box-shadow: 0 4px 24px rgba(0, 0, 0, 0.12);
}
#gallery .g-header {
    display: flex; align-items: center; justify-content: space-between; gap: 12px;
    padding: 7px 12px; border-bottom: 1px solid var(--line);
}
#gallery .g-left { display: flex; align-items: center; gap: 10px; min-width: 0; }
#gallery .g-title { font-size: 13px; font-weight: 600; white-space: nowrap; }
#gallery .g-pill {
    padding: 1px 8px; border-radius: 0; background: var(--card);
    border: 1px solid var(--line); font-size: 12px; white-space: nowrap;
    overflow: hidden; text-overflow: ellipsis;
}
#gallery .g-muted { color: var(--muted); font-size: 12px; white-space: nowrap; }
.g-seg { display: flex; border: 1px solid var(--line); }
.g-seg button {
    border: 0; padding: 3px 10px; cursor: pointer; font: inherit; font-size: 12px;
    background: var(--surface); color: var(--text);
}
.g-seg button + button { border-left: 1px solid var(--line); }
.g-seg button:hover { background: var(--card); }
.g-seg button.active { background: var(--text); color: var(--surface); }
.g-legend { display: flex; align-items: center; gap: 12px; font-size: 12px; color: var(--muted); white-space: nowrap; }
.g-legend i { display: inline-block; width: 8px; height: 8px; margin-right: 5px; border-radius: 0; }
#gallery .g-strip {
    display: flex; gap: 10px; overflow-x: auto; padding: 10px 12px;
    scrollbar-width: none;   /* no visible scrollbar; scroll with the wheel or trackpad */
}
#gallery .g-strip::-webkit-scrollbar { display: none; }
#gallery .g-message { color: var(--muted); padding: 4px 0; }

.g-card {
    flex: none; width: ${CARD_WIDTH}px; box-sizing: border-box; cursor: pointer;
    display: flex; flex-direction: column; gap: 6px; padding: 8px;
    background: var(--card); border: 1px solid var(--line); border-radius: 0;
    transition: border-color 0.1s, background 0.1s;
}
.g-card:hover { border-color: var(--accent); background: var(--surface); }
.g-card canvas {
    display: block; width: 100%; height: auto;
    border: 1px solid var(--line); border-radius: 0; background: #000;
}
.g-name { font-size: 11px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.g-stats { display: flex; gap: 16px; padding-top: 6px; border-top: 1px solid var(--line); }
.g-stat { display: flex; flex-direction: column; gap: 1px; }
.g-stat .g-label { font-size: 10px; color: var(--muted); }
.g-stat .g-sub { font-size: 10px; color: var(--muted); }
.g-stat .g-value { font-size: 13px; font-weight: 600; font-variant-numeric: tabular-nums; }

#g-popup {
    position: fixed; inset: 0; z-index: 20; display: none;
    align-items: center; justify-content: center; background: rgba(0, 0, 0, 0.4);
}
#g-popup .g-panel {
    max-width: 95vw; max-height: 95vh; overflow: auto; box-sizing: border-box;
    display: flex; flex-direction: column; gap: 14px; padding: 18px;
    background: var(--surface); border: 1px solid var(--line); border-radius: 0;
    box-shadow: 0 8px 40px rgba(0, 0, 0, 0.25);
}
#g-popup .g-top { display: flex; justify-content: space-between; align-items: center; gap: 24px; }
#g-popup .g-title { font-size: 17px; font-weight: 600; }
#g-popup .g-close {
    border: 0; border-radius: 0; width: 28px; height: 28px; cursor: pointer;
    background: var(--card); color: var(--muted); font-size: 14px;
}
#g-popup .g-close:hover { color: var(--text); background: var(--line); }
#g-popup canvas { display: block; max-width: 100%; height: auto; border-radius: 0; background: #000; }
#g-popup .g-stat .g-value { font-size: 22px; }
#g-popup .g-stats { flex-wrap: wrap; gap: 28px; border-top: 0; padding-top: 0; }
`;
document.head.appendChild(style);

// Which match lines to draw: "all", "inliers" or "outliers". It applies to the
// cards and the pop-up, and it only has an effect where the inliers are known.
let lineFilter = "all";
const drawn = [];          // the cards on screen: { canvas, match, height }
let openMatch = null;      // the match in the pop-up, if it is open
const filterButtons = [];  // every filter button, so they can all show the current choice

function setLineFilter(value) {
    lineFilter = value;
    for (const { button, value: own } of filterButtons) button.classList.toggle("active", own === value);

    for (const { canvas, match, height } of drawn) drawMatches(canvas, match, height, CARD_MAX_LINES);
    if (openMatch) drawMatches(popupCanvas, openMatch, popupHeight(), POPUP_MAX_LINES);
}

// a row of three buttons: All, Inliers, Outliers
function makeFilterControl() {
    const control = make("div", "g-seg");
    for (const [value, label] of [["all", "All"], ["inliers", "Inliers"], ["outliers", "Outliers"]]) {
        const button = make("button", value === lineFilter ? "active" : "", label);
        button.addEventListener("click", () => setLineFilter(value));
        filterButtons.push({ button, value });
        control.append(button);
    }
    return control;
}

// the key to the line colours
function makeLegend() {
    const legend = make("div", "g-legend");
    for (const [color, word] of [[INLIER_COLOR, "inlier"], [OUTLIER_COLOR, "outlier"]]) {
        const item = make("span", "", word);
        const swatch = make("i");
        swatch.style.background = color;
        item.prepend(swatch);
        legend.append(item);
    }
    return legend;
}

// a small helper: an element with a class and some text
function make(tag, className, text) {
    const element = document.createElement(tag);
    element.className = className ?? "";
    if (text !== undefined) element.textContent = text;
    return element;
}

const gallery = make("div");
gallery.id = "gallery";
const header = make("div", "g-header");
const strip = make("div", "g-strip");
gallery.append(header, strip);

// with no scrollbar, let an ordinary mouse wheel scroll the strip sideways
strip.addEventListener("wheel", event => {
    if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
        strip.scrollLeft += event.deltaY;
        event.preventDefault();
    }
}, { passive: false });
document.body.appendChild(gallery);

const bitmaps = new Map();   // photo file -> decoded image
let latest = 0;              // lets a newer call cancel an older one still drawing

function getBitmap(file) {
    if (!bitmaps.has(file)) bitmaps.set(file, createImageBitmap(file));
    return bitmaps.get(file);
}

export function clearGallery() {
    latest++;
    drawn.length = 0;
    strip.replaceChildren();
    gallery.style.display = "none";
}

// camera: { width, height } of the photos as COLMAP saw them
// source: the selected photo, { name, file, keypoints }
// cards: [{ target, matches, quality, shared }]: target is shaped like source,
//        matches lists [keypoint in source, keypoint in target] for each feature
//        match (null if unknown), quality is { inliers, outliers, ratio, mask }
//        (null if unknown, mask[k] is 1 when matches[k] is an inlier), and shared is the number of 3D points both saw
export async function showGallery({ camera, source, cards }) {
    const mine = ++latest;
    strip.replaceChildren();
    drawn.length = 0;
    gallery.style.display = "flex";

    const left = make("div", "g-left");
    left.append(
        make("span", "g-title", "Camera Connection Gallery"),
        make("span", "g-pill g-mono", source.name),
        make("span", "g-muted", `${cards.length} connected`)
    );
    const right = make("div", "g-legend");
    right.append(makeFilterControl(), makeLegend(), make("span", "", "Click a card to enlarge"));
    header.replaceChildren(left, right);
    // forget the buttons of the old header; the pop-up's buttons stay
    filterButtons.splice(0, filterButtons.length, ...filterButtons.filter(f => f.button.isConnected));

    if (!source.file || !source.keypoints) {
        strip.append(make("div", "g-message", "Photos or keypoints were not saved. Run the reconstruction again."));
        return;
    }

    const leftPhoto = await getBitmap(source.file);

    for (const { target, matches, quality, shared } of cards) {
        if (!target.file || !target.keypoints) continue;

        const rightPhoto = await getBitmap(target.file);
        if (mine !== latest) return;   // a newer selection took over

        const match = { camera, source, target, matches, quality, shared, left: leftPhoto, right: rightPhoto };

        // drawn at the screen's pixel density so it stays sharp, shown at card width
        const canvas = document.createElement("canvas");
        const photoWidth = (CARD_WIDTH - 18) / 2;   // minus card padding and border
        const height = Math.round(photoWidth * camera.height / camera.width * devicePixelRatio);
        drawMatches(canvas, match, height, CARD_MAX_LINES);
        drawn.push({ canvas, match, height });

        const card = make("div", "g-card");
        card.append(canvas, make("div", "g-name g-mono", target.name), makeStats(match, false));
        card.addEventListener("click", () => openPopup(match));
        strip.append(card);
    }
}

// camera: { width, height } of the photos as COLMAP saw them
// point: { index, error, cameras: [{ name, file, x, y }] }, where x and y are the
//        point's keypoint in that photo
export async function showPointGallery({ camera, point, cards }) {
    const mine = ++latest;
    strip.replaceChildren();
    drawn.length = 0;
    gallery.style.display = "flex";

    const left = make("div", "g-left");
    left.append(
        make("span", "g-title", "Point Gallery"),
        make("span", "g-pill g-mono", `Point ${point.index}`),
        make("span", "g-muted", `${cards.length} cameras`)
    );
    const right = make("div", "g-legend");
    right.append(make("span", "", `Reprojection error ${point.error.toFixed(2)} px`), make("span", "", "Click a card to enlarge"));
    header.replaceChildren(left, right);
    filterButtons.splice(0, filterButtons.length, ...filterButtons.filter(f => f.button.isConnected));

    for (const view of cards) {
        if (!view.file) continue;

        const bitmap = await getBitmap(view.file);
        if (mine !== latest) return;   // a newer selection took over

        const canvas = document.createElement("canvas");
        drawCrop(canvas, bitmap, camera, view, Math.round((CARD_WIDTH - 18) * devicePixelRatio));

        const card = make("div", "g-card");
        card.append(canvas, make("div", "g-name g-mono", view.name), makePointStats(view, false, point));
        card.addEventListener("click", () => openPointPopup(bitmap, camera, view, point));
        strip.append(card);
    }

    if (!strip.children.length) {
        strip.append(make("div", "g-message", "Photos were not saved. Run the reconstruction again."));
    }
}

const count = n => n.toLocaleString();
const percent = ratio => `${(ratio * 100).toFixed(1)}%`;

// The numbers for a pair of photos. A card shows three; the pop-up (detailed)
// shows them all: feature matches, inliers, outliers, inlier ratio, shared points.
function makeStats({ matches, quality, shared }, detailed) {
    const stats = make("div", "g-stats");
    const found = matches ? count(matches.length) : "n/a";

    if (detailed) {
        stats.append(
            makeStat("Feature matches", found),
            makeStat("Inliers", quality ? count(quality.inliers) : "n/a"),
            makeStat("Outliers", quality ? count(quality.outliers) : "n/a"),
            makeStat("Inlier ratio", quality ? percent(quality.ratio) : "n/a"),
            makeStat("Shared points", count(shared))
        );
    } else {
        stats.append(
            makeStat("Matches", found),
            makeStat("Inliers", quality ? count(quality.inliers) : "n/a", quality ? percent(quality.ratio) : ""),
            makeStat("Shared", count(shared))
        );
    }
    return stats;
}

function makeStat(label, value, sub) {
    const stat = make("div", "g-stat");
    stat.append(make("span", "g-label", label), make("span", "g-value g-mono", value));
    if (sub) stat.append(make("span", "g-sub", sub));
    return stat;
}

// where the point is in one photo; the pop-up (detailed) adds what the whole point says
function makePointStats({ x, y }, detailed, { error, index }) {
    const stats = make("div", "g-stats");
    stats.append(makeStat("Position", `${x.toFixed(0)}, ${y.toFixed(0)}`));
    if (detailed) {
        stats.append(makeStat("Point", String(index)), makeStat("Reprojection error", `${error.toFixed(2)} px`));
    }
    return stats;
}

// a ring around a point in a photo
function drawRing(ctx, x, y, radius) {
    ctx.strokeStyle = POINT_COLOR;
    ctx.lineWidth = Math.max(2, radius / 5);
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.stroke();
}

// a square close-up of the photo around the point, with a ring on the point
function drawCrop(canvas, bitmap, camera, { x, y }, size) {
    const scale = bitmap.width / camera.width;   // the photo file may be bigger than COLMAP's copy
    const half = CROP_HALF * scale;

    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(bitmap, x * scale - half, y * scale - half, half * 2, half * 2, 0, 0, size, size);
    drawRing(ctx, size / 2, size / 2, size / 10);
}

// the whole photo, with a ring on the point
function drawWhole(canvas, bitmap, camera, { x, y }, height) {
    const scale = height / camera.height;

    canvas.width = Math.round(camera.width * scale);
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    drawRing(ctx, x * scale, y * scale, Math.max(8, height / 60));
}

// Draws the two photos side by side at the given height, with matching
// keypoints joined by lines (at most maxLines of them).
function drawMatches(canvas, { camera, source, target, matches, quality, left, right }, height, maxLines) {
    const scale = height / camera.height;
    const width = Math.round(camera.width * scale);

    canvas.width = width * 2;
    canvas.height = height;

    const ctx = canvas.getContext("2d");
    ctx.drawImage(left, 0, 0, width, height);
    ctx.drawImage(right, width, 0, width, height);

    // a thin divider between the two photos
    ctx.fillStyle = "#fff";
    ctx.fillRect(width - 1, 0, 2, height);

    // a keypoint has 6 numbers: x, y, then its affine shape
    const lines = matches ?? [];

    // which matches to draw: all of them, or only the inliers or the outliers
    const shown = [];
    for (let i = 0; i < lines.length; i++) {
        if (!quality || lineFilter === "all" || (lineFilter === "inliers") === Boolean(quality.mask[i])) {
            shown.push(i);
        }
    }

    const step = Math.max(1, Math.ceil(shown.length / maxLines));
    const dot = Math.max(1.5, height / 120);

    ctx.lineWidth = Math.max(1, height / 200);
    ctx.globalAlpha = 0.85;

    // outliers first, so the inliers are drawn on top of them
    for (const wanted of quality ? [0, 1] : [null]) {
        for (let n = 0; n < shown.length; n += step) {
            const i = shown[n];
            if (quality && quality.mask[i] !== wanted) continue;

            const [a, b] = lines[i];
            const x1 = source.keypoints[6 * a] * scale;
            const y1 = source.keypoints[6 * a + 1] * scale;
            const x2 = width + target.keypoints[6 * b] * scale;
            const y2 = target.keypoints[6 * b + 1] * scale;

            ctx.strokeStyle = ctx.fillStyle = !quality ? UNKNOWN_COLOR : wanted ? INLIER_COLOR : OUTLIER_COLOR;
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(x1, y1, dot, 0, Math.PI * 2);
            ctx.arc(x2, y2, dot, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    ctx.globalAlpha = 1;
}

// ---- pop-up ----

const popup = make("div");
popup.id = "g-popup";

const panel = make("div", "g-panel");
const title = make("div", "g-title g-mono");
const closeButton = make("button", "g-close", "✕");
const popupCanvas = document.createElement("canvas");
const statsSlot = make("div");   // the two numbers go in here

// room for more stats: add elements to this later
const stats = make("div");
stats.id = "match-stats";

const top = make("div", "g-top");
top.append(title, closeButton);
const popupControls = make("div", "g-legend");   // the filter and the key
popupControls.style.justifyContent = "space-between";
popupControls.append(makeFilterControl(), makeLegend());

panel.append(top, popupControls, popupCanvas, statsSlot, stats);
popup.append(panel);
document.body.appendChild(popup);

function closePopup() {
    popup.style.display = "none";
    openMatch = null;
}

const popupHeight = () => Math.round(window.innerHeight * 0.6);

closeButton.addEventListener("click", closePopup);
popup.addEventListener("click", event => {
    if (event.target === popup) closePopup();   // a click on the backdrop
});
document.addEventListener("keydown", event => {
    if (event.key === "Escape") closePopup();
});

function openPopup(match) {
    title.textContent = `${match.source.name} ↔ ${match.target.name}`;
    openMatch = match;
    popupControls.style.display = "";   // the inlier filter and key
    drawMatches(popupCanvas, match, popupHeight(), POPUP_MAX_LINES);
    statsSlot.replaceChildren(makeStats(match, true));
    stats.replaceChildren();   // nothing here yet
    popup.style.display = "flex";
}

// the same pop-up, showing one photo of a picked point
function openPointPopup(bitmap, camera, view, point) {
    title.textContent = `${view.name} · point ${point.index}`;
    openMatch = null;
    popupControls.style.display = "none";   // the inlier filter does not apply
    drawWhole(popupCanvas, bitmap, camera, view, popupHeight());
    statsSlot.replaceChildren(makePointStats(view, true, point));
    stats.replaceChildren();
    popup.style.display = "flex";
}
