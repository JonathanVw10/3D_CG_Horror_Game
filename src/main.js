// USER
import {
  createScene,
  createCamera,
  createRenderer,
  setupWindowResize,
} from './core/renderer.js';
import { buildDemoScene } from './world/demoScene.js';
import { setupFppMouseLook } from './player/fppCamera.js';

// AIFIX - Kenapa error dan layar menjadi hitam agak nge glitch, di console ada
//         kesalahan pada WebGPU
async function startApp() {
  const scene = createScene();
  const camera = createCamera();
  const renderer = createRenderer();

  buildDemoScene(scene);
  setupFppMouseLook(camera, renderer.domElement);
  setupWindowResize(camera, renderer);

  await renderer.init();

  function renderFrame() {
    renderer.render(scene, camera);
  }

  renderer.setAnimationLoop(renderFrame);
}

startApp();
