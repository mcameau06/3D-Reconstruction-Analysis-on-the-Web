// The column of boxes in the top-left corner. status.js and stats.js each add
// a box to it, so the stats always sit under the status lines, whatever height
// those grow to.
export const hud = document.createElement("div");

Object.assign(hud.style, {
    position: "fixed",
    top: "12px",
    left: "12px",
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-start",
    gap: "6px",
    zIndex: "10",
    pointerEvents: "none"   // doesn't block orbit controls
});

document.body.appendChild(hud);
