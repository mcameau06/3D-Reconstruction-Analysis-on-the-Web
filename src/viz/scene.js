import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export function initScene(container) {

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x000000);
    // holds the reconstruction; fitReconstruction orients and scales it
    const world = new THREE.Group();
    scene.add(world);

    const camera = new THREE.PerspectiveCamera(
        60,
        container.clientWidth / container.clientHeight,
        0.01,
        1000
    );

    camera.position.set(5, 5, 5);

    const renderer = new THREE.WebGLRenderer({antialias: true});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth,container.clientHeight);
    container.appendChild(renderer.domElement);

    window.addEventListener("resize", () => {
        camera.aspect = container.clientWidth / container.clientHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(container.clientWidth, container.clientHeight);
    });

    const controls = new OrbitControls(
        camera,
        renderer.domElement
    );
    controls.enableDamping = true;

    const grid = new THREE.GridHelper(20, 20, 0x333333, 0x222222);
    const axes = new THREE.AxesHelper(2);
    scene.add(grid, axes);

    renderer.setAnimationLoop(() => {
        controls.update();
        renderer.render(scene, camera);
    });

    return { scene, world, camera, renderer, controls, model: null, cloud: null, frustums: null, reconstruction: null, cameraPoints: null, viewGraph: null };
}
