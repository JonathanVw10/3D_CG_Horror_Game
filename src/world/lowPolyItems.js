// Nama : Jonathan Valent Waluya
// NRP : 2472010

// AI GEN - Buat model 3D low-poly prosedural untuk item game (crowbar, kunci, baterai) agar ringan dan bergaya horor low-res
import * as THREE from 'three/webgpu';

function createLowPolyCrowbar() {
  const group = new THREE.Group();
  const redMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    roughness: 0.6,
    metalness: 0.4,
    flatShading: true,
  });
  const tipMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.4,
    metalness: 0.7,
    flatShading: true,
  });

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.55, 6), redMat);
  group.add(shaft);

  const hook = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 0.04), tipMat);
  hook.position.set(0.05, 0.28, 0);
  hook.rotation.z = -0.45;
  group.add(hook);

  const hookTip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.035, 0.04), tipMat);
  hookTip.position.set(0.11, 0.23, 0);
  hookTip.rotation.z = -1.2;
  group.add(hookTip);

  const bottomTip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.07, 0.035), tipMat);
  bottomTip.position.set(-0.02, -0.29, 0);
  bottomTip.rotation.z = 0.35;
  group.add(bottomTip);

  return group;
}

function createLowPolyKey(colorHex) {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.45,
    metalness: 0.75,
    flatShading: true,
  });

  const bow = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.02, 5, 6), mat);
  bow.position.y = 0.14;
  group.add(bow);

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.24, 6), mat);
  shaft.position.y = -0.05;
  group.add(shaft);

  const tooth1 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.035, 0.02), mat);
  tooth1.position.set(0.035, -0.14, 0);
  group.add(tooth1);

  const tooth2 = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.03, 0.02), mat);
  tooth2.position.set(0.028, -0.09, 0);
  group.add(tooth2);

  return group;
}

function createLowPolyBattery() {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x166534,
    roughness: 0.7,
    metalness: 0.2,
    flatShading: true,
  });
  const capMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.4,
    metalness: 0.7,
    flatShading: true,
  });
  const terminalMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.35,
    metalness: 0.8,
    flatShading: true,
  });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.22, 8), bodyMat);
  body.position.y = -0.03;
  group.add(body);

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.07, 8), capMat);
  cap.position.y = 0.115;
  group.add(cap);

  const nub = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 6), terminalMat);
  nub.position.y = 0.165;
  group.add(nub);

  return group;
}

export function createLowPolyItem(config) {
  let model;
  if (config.id === 'crowbar') {
    model = createLowPolyCrowbar();
  } else if (config.id === 'old_gold_key') {
    model = createLowPolyKey(0xd4af37);
  } else if (config.id === 'old_key') {
    model = createLowPolyKey(0x94a3b8);
  } else if (config.id === 'key') {
    model = createLowPolyKey(0x64748b);
  } else if (config.id === 'battery') {
    model = createLowPolyBattery();
  } else if (config.id === 'flashlight') {
    model = createLowPolyFlashlight();
  } else {
    model = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.2, 0.2),
      new THREE.MeshStandardMaterial({ color: 0xffffff, flatShading: true })
    );
  }

  if (config.rotation) {
    model.rotation.set(
      config.rotation.x || 0,
      config.rotation.y || 0,
      config.rotation.z || 0
    );
  }

  return model;
}

// AI GEN - Buat model 3D flashlight low-poly untuk tangan pemain
export function createLowPolyFlashlight() {
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.7,
    metalness: 0.3,
    flatShading: true,
  });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.5,
    metalness: 0.6,
    flatShading: true,
  });
  const lensMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfef08a,
    emissiveIntensity: 0.2,
    roughness: 0.2,
    flatShading: true,
  });

  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.03, 0.24, 8), bodyMat);
  handle.rotation.x = Math.PI / 2;
  group.add(handle);

  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.036, 0.08, 8), headMat);
  head.rotation.x = Math.PI / 2;
  head.position.z = -0.14;
  group.add(head);

  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.015, 8), lensMat);
  lens.rotation.x = Math.PI / 2;
  lens.position.z = -0.18;
  group.add(lens);

  group.userData.lensMat = lensMat;
  return group;
}
