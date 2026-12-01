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

  // Lantai Grid (1 kotak = 1 meter)
  const grid = new THREE.GridHelper(20, 20);
  scene.add(grid);

  // 4 Kubus penanda arah di sekeliling kamera
  buatKubus(scene, 0x44dd66,  0, 0.75, -5); // Depan (Hijau)
  buatKubus(scene, 0xff9933,  5, 0.75,  0); // Kanan (Oranye)
  buatKubus(scene, 0x3388ff, -5, 0.75,  0); // Kiri (Biru)
  buatKubus(scene, 0xee4444,  0, 0.75,  5); // Belakang (Merah)
}
