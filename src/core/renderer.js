// USER
import * as THREE from 'three/webgpu';
import { CAMERA_CONFIG, SCENE_CONFIG } from '../config.js';

// USER
export function createScene() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SCENE_CONFIG.backgroundColor);
  return scene;
}

// AIFIX - Kenapa saat kamera digeser kiri dan kanan, ia miring ke bawah, kadang juga ke atas?
export function createCamera() {
  const aspect = window.innerWidth / window.innerHeight;
  const camera = new THREE.PerspectiveCamera(
    CAMERA_CONFIG.fov,
    aspect,
    CAMERA_CONFIG.near,
    CAMERA_CONFIG.far
  );
  camera.position.set(0, CAMERA_CONFIG.eyeHeight, 0);
  camera.rotation.order = 'YXZ'; // Wajib untuk FPP agar tidak miring saat menoleh
  return camera;
}

// USER
export function createRenderer() {
  const renderer = new THREE.WebGPURenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  document.body.appendChild(renderer.domElement);
  return renderer;
}

// USER
export function setupWindowResize(camera, renderer) {
  function onResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  }
  window.addEventListener('resize', onResize);
}
