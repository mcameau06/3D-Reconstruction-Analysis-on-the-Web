import * as ort from "onnxruntime-web/webgpu";

// Sessions are expensive to create, so each model is loaded once and reused.
const sessions = {};

async function createSession(file) {
    const url = `${import.meta.env.BASE_URL}models/${file}`;

    // try WebGPU on its own first, so a failure is reported instead of silently using wasm
    try {
        const session = await ort.InferenceSession.create(url, { executionProviders: ["webgpu"] });
        console.log(`[onnx] ${file}: using webgpu`);
        return session;
    } catch (error) {
        console.warn(`[onnx] ${file}: webgpu failed, using wasm instead.`, error);
        return ort.InferenceSession.create(url, { executionProviders: ["wasm"] });
    }
}

function getSession(file) {
    sessions[file] ??= createSession(file);
    return sessions[file];
}

// one model that does SuperPoint + LightGlue for a whole batch of image pairs
export const getPipeline = () => getSession("superpoint_lightglue_pipeline.onnx");

export { ort };
