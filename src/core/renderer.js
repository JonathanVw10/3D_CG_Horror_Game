// USER
import * as THREE from 'three/webgpu';
import { CAMERA_CONFIG, SCENE_CONFIG } from '../config.js';

// USER
export function createScene() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SCENE_CONFIG.backgroundColor);
  // AI MOD - Tambahkan kabut (THREE.Fog) di sekitar pemain agar objek di luar bubble menyatu dengan gelap sebelum batas camera.far
  scene.fog = new THREE.Fog(
    SCENE_CONFIG.fogColor,
    SCENE_CONFIG.fogNear,
    SCENE_CONFIG.fogFar
  );
  return scene;
}

// AI FIX - Kenapa saat kamera digeser kiri dan kanan, ia miring ke bawah, kadang juga ke atas?
export function createCamera() {
  const aspect = window.innerWidth / window.innerHeight;
  const camera = new THREE.PerspectiveCamera(
    CAMERA_CONFIG.fov,
    aspect,
    CAMERA_CONFIG.near,
    CAMERA_CONFIG.far
  );
  camera.position.set(0, CAMERA_CONFIG.eyeHeight, 0);
  // AI FIX - Atur urutan rotasi YXZ pada kamera agar tidak miring saat menoleh
  camera.rotation.order = 'YXZ';
  return camera;
}

// USER
export function createRenderer() {
  const renderer = new THREE.WebGPURenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  // AI MOD - Batasi pixel ratio renderer maksimal 1.25 agar beban pixel shading tetap ringan pada layar resolusi tinggi
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
  // AI FIX - Nonaktifkan shadowMap karena pencahayaan ruangan sudah di-bake ke lightmap sehingga bebas artefak dan stutter
  renderer.shadowMap.enabled = false;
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
