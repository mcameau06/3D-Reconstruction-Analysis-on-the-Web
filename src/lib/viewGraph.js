// The view graph: each camera is a node, and an edge joins two cameras that are
// related. An edge is stored as { a, b, count } under the key "a-b" (a < b).
// What "related" means gives two kinds of edges, and so two ways to build it:
//
// Covisibility edges: two cameras both saw at least one of the same
//   reconstructed 3D points. count = shared points.
// Matching edges: the matcher found feature matches between two cameras.
//   count = raw feature matches.

// A point's track lists the [image index, keypoint index] pairs that saw it.
export function buildCovisibilityGraph({ points }) {
    const edges = new Map();

    for (const { track } of points) {
        const images = [...new Set(track.map(([image]) => image))];

        for (let i = 0; i < images.length; i++) {
            for (let j = i + 1; j < images.length; j++) {
                const a = Math.min(images[i], images[j]);
                const b = Math.max(images[i], images[j]);
                const key = `${a}-${b}`;

                if (!edges.has(key)) edges.set(key, { a, b, count: 0 });
                edges.get(key).count++;
            }
        }
    }

    return edges;
}

// `matches` is the matcher's output: [{ a, b, ia, ib }] (see featureMatchesBetween in lib/util.js).
export function buildMatchingGraph(matches) {
    const edges = new Map();

    for (const { a, b, ia } of matches) {
        if (ia.length === 0) continue;
        const low = Math.min(a, b);
        const high = Math.max(a, b);
        edges.set(`${low}-${high}`, { a: low, b: high, count: ia.length });
    }

    return edges;
}

// How many shared points or matches (depending on the graph) connect two
// cameras, or 0 if they are not connected.
export function edgeCount(graph, i, j) {
    return graph.get(`${Math.min(i, j)}-${Math.max(i, j)}`)?.count ?? 0;
}

// The cameras connected to one camera, strongest connection first:
// [{ image, count }]. Edges with fewer than minCount shared points are ignored.
export function neighbours(graph, imageIndex, minCount = 1) {
    const result = [];

    for (const { a, b, count } of graph.values()) {
        if (count < minCount) continue;
        if (a === imageIndex) result.push({ image: b, count });
        if (b === imageIndex) result.push({ image: a, count });
    }

    return result.sort((x, y) => y.count - x.count);
}
