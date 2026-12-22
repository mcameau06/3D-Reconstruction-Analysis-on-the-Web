import { hud } from './hud.js';

const el = document.createElement("div");
el.id = "status";
el.style.order = "0";   // first in the column, whatever the import order
hud.appendChild(el);

let stages = [];     // each: { name, text, start }
let startAll = 0;

function render() {
  el.textContent = stages.map(s => `${s.name}: ${s.text}`).join("\n");
}

function seconds(start) {
  return ((performance.now() - start) / 1000).toFixed(2) + "s";
}

// the lines as plain { name, text } objects, ready to be saved
export function getStages() {
  return stages.map(({ name, text }) => ({ name, text }));
}

// shows lines that were saved earlier
export function setStages(saved) {
  stages = saved.map(({ name, text }) => ({ name, text, running: false }));
  render();
}

export function clearStatus() {
  stages = [];
  startAll = performance.now();
  render();
}

// removes the lines whose name starts with prefix, such as an earlier run of the same step
export function removeStages(prefix) {
  stages = stages.filter(stage => !stage.name.startsWith(prefix));
  render();
}

// adds a new line at the bottom
export function startStage(name) {
  stages.push({ name, text: "running...", start: performance.now(), running: true });
  render();
}

// changes the text of the newest line (live progress)
export function updateStage(text) {
  stages.at(-1).text = text;
  render();
}

// marks the newest line done and adds its time
export function finishStage(text) {
  const stage = stages.at(-1);
  stage.text = `done, ${text} (${seconds(stage.start)})`;
  stage.running = false;
  render();
}

// marks the running stage as failed; if none is running, adds an Error line
export function failStage(message) {
  const stage = stages.at(-1);
  if (stage?.running) {
    stage.text = `FAILED, ${message}`;
    stage.running = false;
  } else {
    stages.push({ name: "Error", text: message });
  }
  render();
}

export function finishAll() {
  stages.push({ name: "Total", text: seconds(startAll) });
  render();
}