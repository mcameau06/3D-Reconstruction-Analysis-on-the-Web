// The example photos are hosted in the mcameau06/examples repo: buddha/00001._c.png to 00067._c.png.
const BASE_URL = "https://raw.githubusercontent.com/mcameau06/examples/main/buddha/";
const EXAMPLE_COUNT = 67;

// Downloads the example photos as File objects, like ones chosen from disk.
// onProgress(done, total) is called after each photo.
export async function loadExampleImages(onProgress) {
    const files = [];

    for (let i = 1; i <= EXAMPLE_COUNT; i++) {
        const name = `${String(i).padStart(5, "0")}._c.png`;
        const response = await fetch(BASE_URL + name);
        if (!response.ok) throw new Error(`Could not load ${name} (${response.status})`);

        files.push(new File([await response.blob()], name, { type: "image/png" }));
        onProgress?.(i, EXAMPLE_COUNT);
    }

    return files;
}
