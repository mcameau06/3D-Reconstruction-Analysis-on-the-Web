import * as THREE from 'three';

// drawn on top, so edges stay visible through the point cloud
const material = new THREE.LineBasicMaterial({
    vertexColors: true,
    depthTest: false,
    transparent: true
});

const weakColor = new THREE.Color(0x335577);
const strongColor = new THREE.Color(0x66ddff);

// Draws a line from one camera to each camera it is connected to, brighter
// for more shared points. `neighbours` is [{ image, count }]. Passing no
// neighbours clears the lines.
export function showViewGraph(viewer, imageIndex, neighbours) {
    if (viewer.viewGraph) {
        viewer.model.remove(viewer.viewGraph);
        viewer.viewGraph.geometry.dispose();
        viewer.viewGraph = null;
    }
    if (!neighbours?.length || !viewer.model) return;

    // a pyramid's position is its camera's position
    const position = new Map(
        viewer.frustums.children.map(f => [f.userData.imageIndex, f.position])
    );
    const from = position.get(imageIndex);
    if (!from) return;

    const strongest = neighbours[0].count;
    const positions = [];
    const colors = [];

    for (const { image, count } of neighbours) {
        const to = position.get(image);
        if (!to) continue;

        const color = weakColor.clone().lerp(strongColor, count / strongest);
        positions.push(...from.toArray(), ...to.toArray());
        colors.push(...color.toArray(), ...color.toArray());
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));

    viewer.viewGraph = new THREE.LineSegments(geometry, material);
    viewer.viewGraph.renderOrder = 1;
    viewer.model.add(viewer.viewGraph);   // inside the model, so it shares its transform
}
