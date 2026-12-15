import * as THREE from 'three/webgpu';

// USER
function buatKubus(scene, warna, x, y, z) {
  const geometry = new THREE.BoxGeometry(1.5, 1.5, 1.5);
  const material = new THREE.MeshStandardMaterial({ color: warna });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  scene.add(mesh);
  return mesh;
}

// USER
export function buildDemoScene(scene) {
  // AI MOD - Redupkan pencahayaan dasar ruangan enclosed dan hilangkan cahaya luar ruangan agar lampu atap serta senter lebih menonjol
  const ambientLight = new THREE.AmbientLight(0xb8c4d8, 0.16);
  scene.add(ambientLight);

  // AI MOD - Tambahkan pencahayaan hemisphere redup agar bahan logam kunci, baterai, paku, dan crowbar tetap terbaca tanpa GridHelper
  const hemiLight = new THREE.HemisphereLight(0x94a3b8, 0x0f172a, 0.22);
  scene.add(hemiLight);
}
