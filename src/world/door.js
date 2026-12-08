//ai Modify - Buatkan 1 tembok dan pintu biasa bergaya game horor warna coklat low-poly yang lebih menyeramkan tanpa lag
import * as THREE from 'three/webgpu';
import { DOOR_CONFIG, PLAYER_CONFIG } from '../config.js';

//ai Modify - Bangun tembok kiri, kanan, dan balok atas pintu dengan celah pintu di tengah
function buildDoorWall(scene) {
  const {
    wallX,
    wallStartZ,
    wallEndZ,
    wallHeight,
    wallDepth,
    doorCenterZ,
    doorWidth,
    doorHeight,
  } = DOOR_CONFIG;

  const doorMinZ = doorCenterZ - doorWidth / 2;
  const doorMaxZ = doorCenterZ + doorWidth / 2;
  const northLen = doorMinZ - wallStartZ;
  const southLen = wallEndZ - doorMaxZ;
  const lintelHeight = wallHeight - doorHeight;

  const wallMat = new THREE.MeshStandardMaterial({
    color: 0x2c323e,
    roughness: 0.95,
    metalness: 0.04,
    flatShading: true,
  });

  const northWall = new THREE.Mesh(
    new THREE.BoxGeometry(wallDepth, wallHeight, northLen),
    wallMat
  );
  northWall.position.set(wallX, wallHeight / 2, wallStartZ + northLen / 2);
  scene.add(northWall);

  const southWall = new THREE.Mesh(
    new THREE.BoxGeometry(wallDepth, wallHeight, southLen),
    wallMat
  );
  southWall.position.set(wallX, wallHeight / 2, doorMaxZ + southLen / 2);
  scene.add(southWall);

  const lintel = new THREE.Mesh(
    new THREE.BoxGeometry(wallDepth, lintelHeight, doorWidth),
    wallMat
  );
  lintel.position.set(wallX, doorHeight + lintelHeight / 2, doorCenterZ);
  scene.add(lintel);

  return [
    {
      minX: wallX - wallDepth / 2,
      maxX: wallX + wallDepth / 2,
      minZ: wallStartZ,
      maxZ: doorMinZ,
    },
    {
      minX: wallX - wallDepth / 2,
      maxX: wallX + wallDepth / 2,
      minZ: doorMaxZ,
      maxZ: wallEndZ,
    },
  ];
}

//ai Modify - Buat kusen kayu lapuk berwarna coklat sangat gelap di sekeliling lubang pintu
function buildDoorFrame(scene) {
  const { wallX, wallDepth, doorCenterZ, doorWidth, doorHeight } = DOOR_CONFIG;
  const frameThickness = 0.065;
  const frameDepth = wallDepth + 0.05;
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x24140b,
    roughness: 0.94,
    metalness: 0.05,
    flatShading: true,
  });

  const postGeo = new THREE.BoxGeometry(frameDepth, doorHeight, frameThickness);
  const northPost = new THREE.Mesh(postGeo, frameMat);
  northPost.position.set(
    wallX,
    doorHeight / 2,
    doorCenterZ - doorWidth / 2 + frameThickness / 2
  );
  scene.add(northPost);

  const southPost = new THREE.Mesh(postGeo, frameMat);
  southPost.position.set(
    wallX,
    doorHeight / 2,
    doorCenterZ + doorWidth / 2 - frameThickness / 2
  );
  scene.add(southPost);

  const topFrame = new THREE.Mesh(
    new THREE.BoxGeometry(frameDepth, frameThickness, doorWidth),
    frameMat
  );
  topFrame.position.set(wallX, doorHeight - frameThickness / 2, doorCenterZ);
  scene.add(topFrame);
}

//ai Modify - Buat model daun pintu kayu coklat tua yang lebih serem (papan renggang, jeruji intip, goresan cakar, bercak darah, engsel & gagang berkarat)
function createLowPolyBrownDoor(leafWidth, leafHeight) {
  const doorGroup = new THREE.Group();
  const leafThickness = 0.07;

  const woodDarkMat = new THREE.MeshStandardMaterial({
    color: 0x3b2213,
    roughness: 0.94,
    metalness: 0.03,
    flatShading: true,
  });
  const woodAgedMat = new THREE.MeshStandardMaterial({
    color: 0x4b2c19,
    roughness: 0.92,
    metalness: 0.03,
    flatShading: true,
  });
  const woodTrimMat = new THREE.MeshStandardMaterial({
    color: 0x26140a,
    roughness: 0.95,
    metalness: 0.04,
    flatShading: true,
  });
  const rustIronMat = new THREE.MeshStandardMaterial({
    color: 0x2b2421,
    roughness: 0.78,
    metalness: 0.62,
    flatShading: true,
  });
  const scratchMat = new THREE.MeshStandardMaterial({
    color: 0x7c593c,
    roughness: 0.9,
    metalness: 0.02,
    flatShading: true,
  });
  const bloodMat = new THREE.MeshStandardMaterial({
    color: 0x4a0808,
    roughness: 0.55,
    metalness: 0.08,
    flatShading: true,
  });
  const voidMat = new THREE.MeshStandardMaterial({
    color: 0x050507,
    roughness: 1.0,
    metalness: 0.0,
    flatShading: true,
  });

  // Hitbox utama transparan agar raycast tetap akurat meski papan renggang
  const hitbox = new THREE.Mesh(
    new THREE.BoxGeometry(leafThickness + 0.04, leafHeight, leafWidth),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitbox.position.set(0, leafHeight / 2, leafWidth / 2);
  doorGroup.add(hitbox);

  // 5 bilah papan vertikal lapuk dengan celah gelap & sedikit perbedaan tebal
  const plankCount = 5;
  const plankWidth = (leafWidth - 0.03) / plankCount;
  for (let i = 0; i < plankCount; i += 1) {
    const mat = i % 2 === 0 ? woodDarkMat : woodAgedMat;
    const thicknessJitter = i % 2 === 0 ? 0.008 : 0;
    const plank = new THREE.Mesh(
      new THREE.BoxGeometry(
        leafThickness + thicknessJitter,
        leafHeight,
        plankWidth - 0.01
      ),
      mat
    );
    plank.position.set(
      0,
      leafHeight / 2,
      0.015 + plankWidth * (i + 0.5)
    );
    doorGroup.add(plank);
  }

  // Palang kayu miring/tua di bagian atas, tengah, dan bawah pintu
  const braceSpecs = [
    { y: 0.34, rotX: 0.025 },
    { y: 1.14, rotX: -0.02 },
    { y: 1.96, rotX: 0.018 },
  ];
  for (const spec of braceSpecs) {
    const brace = new THREE.Mesh(
      new THREE.BoxGeometry(leafThickness + 0.024, 0.1, leafWidth - 0.08),
      woodTrimMat
    );
    brace.position.set(0, spec.y, leafWidth / 2);
    brace.rotation.x = spec.rotX;
    doorGroup.add(brace);
  }

  // Palang kayu diagonal agar terkesan pintu ruang bawah tanah tua
  const diagBrace = new THREE.Mesh(
    new THREE.BoxGeometry(leafThickness + 0.02, 0.085, 0.95),
    woodTrimMat
  );
  diagBrace.position.set(0, 0.74, leafWidth / 2);
  diagBrace.rotation.x = 0.68;
  doorGroup.add(diagBrace);

  // Lubang intip gelap berjeruji besi berkarat di ketinggian mata
  const windowY = 1.56;
  const windowZ = leafWidth / 2;
  const windowVoid = new THREE.Mesh(
    new THREE.BoxGeometry(leafThickness + 0.014, 0.32, 0.28),
    voidMat
  );
  windowVoid.position.set(0, windowY, windowZ);
  doorGroup.add(windowVoid);

  const windowFrame = new THREE.Mesh(
    new THREE.BoxGeometry(leafThickness + 0.008, 0.37, 0.33),
    rustIronMat
  );
  windowFrame.position.set(0, windowY, windowZ);
  doorGroup.add(windowFrame);

  const barGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.33, 5);
  for (const offsetZ of [-0.08, 0, 0.08]) {
    const bar = new THREE.Mesh(barGeo, rustIronMat);
    bar.position.set(0, windowY, windowZ + offsetZ);
    doorGroup.add(bar);
  }

  // Dua engsel besi berkarat besar di sisi engsel (z dekat 0)
  for (const hingeY of [0.42, 1.78]) {
    const strap = new THREE.Mesh(
      new THREE.BoxGeometry(leafThickness + 0.028, 0.08, 0.34),
      rustIronMat
    );
    strap.position.set(0, hingeY, 0.17);
    doorGroup.add(strap);
  }

  // Plat kunci & gagang tuas besi berkarat di sisi kanan pintu
  const lockPlate = new THREE.Mesh(
    new THREE.BoxGeometry(leafThickness + 0.026, 0.2, 0.07),
    rustIronMat
  );
  lockPlate.position.set(0, 1.0, leafWidth - 0.14);
  lockPlate.rotation.x = 0.06;
  doorGroup.add(lockPlate);

  const handleAxle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.016, 0.016, 0.14, 6),
    rustIronMat
  );
  handleAxle.rotation.z = Math.PI / 2;
  handleAxle.position.set(0, 1.03, leafWidth - 0.14);
  doorGroup.add(handleAxle);

  for (const sideX of [-0.065, 0.065]) {
    const lever = new THREE.Mesh(
      new THREE.BoxGeometry(0.02, 0.024, 0.11),
      rustIronMat
    );
    lever.position.set(sideX, 1.02, leafWidth - 0.19);
    lever.rotation.x = 0.12;
    doorGroup.add(lever);
  }

  // Goresan cakar di papan & bercak darah gelap di sekitar gagang
  const scratchGeo = new THREE.BoxGeometry(leafThickness + 0.018, 0.34, 0.016);
  for (let i = 0; i < 4; i += 1) {
    const scratch = new THREE.Mesh(scratchGeo, scratchMat);
    scratch.position.set(0, 1.24 - i * 0.03, 0.38 + i * 0.045);
    scratch.rotation.x = -0.38;
    doorGroup.add(scratch);
  }

  const bloodSplatter1 = new THREE.Mesh(
    new THREE.BoxGeometry(leafThickness + 0.014, 0.22, 0.14),
    bloodMat
  );
  bloodSplatter1.position.set(0, 0.92, leafWidth - 0.2);
  bloodSplatter1.rotation.x = 0.15;
  doorGroup.add(bloodSplatter1);

  const bloodDrip = new THREE.Mesh(
    new THREE.BoxGeometry(leafThickness + 0.014, 0.32, 0.035),
    bloodMat
  );
  bloodDrip.position.set(0, 0.72, leafWidth - 0.22);
  doorGroup.add(bloodDrip);

  const bloodSplatter2 = new THREE.Mesh(
    new THREE.BoxGeometry(leafThickness + 0.014, 0.16, 0.16),
    bloodMat
  );
  bloodSplatter2.position.set(0, 1.22, 0.44);
  bloodSplatter2.rotation.x = -0.22;
  doorGroup.add(bloodSplatter2);

  return { doorGroup, hitbox };
}

//ai Modify - Pasang tembok dan 1 pintu horor coklat seram dengan lampu berkedip redup dan animasi engsel berderit
export function loadHorrorDoor(scene) {
  const wallColliders = buildDoorWall(scene);
  buildDoorFrame(scene);

  const { wallX, wallDepth, doorCenterZ, doorWidth, doorHeight } = DOOR_CONFIG;
  const frameInset = 0.06;
  const leafWidth = doorWidth - frameInset * 2;
  const leafHeight = doorHeight - frameInset;

  // Lampu horor redup berkedip di depan pintu agar suasana mencekam tetap hemat GPU
  const doorLight = new THREE.PointLight(0xd8b48a, 1.6, 5.5, 1.7);
  doorLight.position.set(wallX - 1.35, 2.25, doorCenterZ);
  scene.add(doorLight);

  const hingePivot = new THREE.Group();
  hingePivot.position.set(wallX, 0, doorCenterZ - leafWidth / 2);

  const { doorGroup, hitbox } = createLowPolyBrownDoor(leafWidth, leafHeight);
  hingePivot.add(doorGroup);
  scene.add(hingePivot);

  const doorCollider = {
    minX: wallX - wallDepth / 2,
    maxX: wallX + wallDepth / 2,
    minZ: doorCenterZ - doorWidth / 2,
    maxZ: doorCenterZ + doorWidth / 2,
  };

  let isOpen = false;
  let currentAngle = 0;
  let targetAngle = 0;
  let eerieTime = 0;

  const raycaster = new THREE.Raycaster();
  const screenCenter = new THREE.Vector2(0, 0);

  return {
    //ai Modify - Cek apakah pintu kayu sedang terbuka
    isOpen() {
      return isOpen;
    },

    //ai Modify - Kembalikan collider tembok serta pintu jika pintu masih tertutup
    getColliders() {
      if (isOpen && Math.abs(currentAngle) > Math.PI / 4) {
        return wallColliders;
      }
      return [...wallColliders, doorCollider];
    },

    //ai Modify - Deteksi apakah pemain sedang membidik atau berdiri di depan pintu coklat
    findTarget(camera) {
      raycaster.setFromCamera(screenCenter, camera);
      raycaster.far = PLAYER_CONFIG.interactDistance;

      const hits = raycaster.intersectObject(hitbox, false);
      if (hits.length > 0) {
        return true;
      }

      const camForward = new THREE.Vector3();
      camera.getWorldDirection(camForward);
      camForward.y = 0;
      if (camForward.lengthSq() > 0) camForward.normalize();

      const toDoor = new THREE.Vector3(
        wallX - camera.position.x,
        0,
        doorCenterZ - camera.position.z
      );
      const dist = toDoor.length();
      if (dist <= 2.35 && dist > 0.01) {
        toDoor.normalize();
        if (camForward.dot(toDoor) >= 0.65) {
          return true;
        }
      }

      return false;
    },

    //ai Modify - Buka atau tutup pintu coklat saat pemain berinteraksi
    toggle() {
      isOpen = !isOpen;
      targetAngle = isOpen ? Math.PI / 2 : 0;
      return isOpen;
    },

    //ai Modify - Putar engsel pintu perlahan seperti berderit & tambahkan kedipan lampu horor ringan
    update(deltaSeconds) {
      eerieTime += deltaSeconds;

      // Kedipan halus lampu lorong di depan pintu horor
      const pulse = Math.sin(eerieTime * 7.3) * Math.sin(eerieTime * 19.1);
      doorLight.intensity = pulse > 0.72 ? 0.65 : 1.65;

      const diff = targetAngle - currentAngle;
      if (Math.abs(diff) < 0.002) {
        currentAngle = targetAngle;
      } else {
        currentAngle += diff * Math.min(1, deltaSeconds * 4.5);
      }

      // Getaran tipis berhantu sesaat setiap beberapa detik ketika pintu tertutup
      let rattle = 0;
      if (!isOpen && currentAngle === 0) {
        const cycle = eerieTime % 5.5;
        if (cycle < 0.25) {
          rattle = Math.sin(cycle * 55) * 0.005;
        }
      }

      hingePivot.rotation.y = currentAngle + rattle;
    },
  };
}
