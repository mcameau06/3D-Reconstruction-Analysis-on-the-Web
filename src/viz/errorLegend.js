import { hud } from './hud.js';
import { errorColor, ERROR_MAX } from './errorColors.js';

const el = document.createElement("div");
el.id = "error-legend";
Object.assign(el.style, {
    padding: "6px 10px",
    font: "10px monospace",
    color: "#fff",
    background: "rgba(0, 0, 0, 0.6)",
    borderRadius: "4px",
    display: "none",
    order: "2"   // under the stats box
});

const title = document.createElement("div");
title.textContent = "Reprojection error";
title.style.marginBottom = "4px";

// a row of flat colour blocks from 0 px to ERROR_MAX px, with the end values beside it
const row = document.createElement("div");
Object.assign(row.style, { display: "flex", alignItems: "center", gap: "6px" });

const blocks = document.createElement("div");
blocks.style.display = "flex";
for (let i = 0; i <= 8; i++) {
    const block = document.createElement("div");
    Object.assign(block.style, {
        width: "14px",
        height: "10px",
        background: errorColor(ERROR_MAX * i / 8).getStyle()
    });
    blocks.append(block);
}

const low = document.createElement("span");
low.textContent = "0 px";
const high = document.createElement("span");
high.textContent = `${ERROR_MAX}+ px`;

row.append(low, blocks, high);
el.append(title, row);
hud.appendChild(el);

export function showErrorLegend(visible) {
    el.style.display = visible ? "block" : "none";
}
