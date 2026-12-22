// The example photos in public/buddha_mini6: 00001._c.png to 00006._c.png.
// A static site cannot list a folder, so the names are made from that pattern.
const EXAMPLE_COUNT = 6;

// Downloads the example photos as File objects, like ones chosen from disk.
// onProgress(done, total) is called after each photo.
export async function loadExampleImages(onProgress) {
    const files = [];

    for (let i = 1; i <= EXAMPLE_COUNT; i++) {
        const name = `${String(i).padStart(5, "0")}._c.png`;
        const response = await fetch(`${import.meta.env.BASE_URL}buddha_mini6/${name}`);
        if (!response.ok) throw new Error(`Could not load ${name} (${response.status})`);

        files.push(new File([await response.blob()], name, { type: "image/png" }));
        onProgress?.(i, EXAMPLE_COUNT);
    }

    return files;
}
