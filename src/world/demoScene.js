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
  // Cahaya dasar
  const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
  scene.add(ambientLight);

  const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
  dirLight.position.set(5, 10, 5);
  scene.add(dirLight);

  //ai Modify - Tambahkan pencahayaan hemisphere agar bahan logam kunci, baterai, paku, dan crowbar tidak gelap
  const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.9);
  scene.add(hemiLight);

  // Lantai Grid (1 kotak = 1 meter)
  const grid = new THREE.GridHelper(20, 20);
  scene.add(grid);
  //ai Modify - Hapus kubus warna penanda arah supaya scene fokus ke dua tembok dan papan plank saja
}
