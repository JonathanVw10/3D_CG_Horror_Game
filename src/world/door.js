//AI Generate buatkan pintu yang seram tapi resolusi dan qualitynya tidak terlalu tinggi
//ai Modify - Buatkan 1 tembok dan pintu biasa bergaya game horor warna coklat low-poly yang lebih menyeramkan tanpa lag
import * as THREE from 'three/webgpu';
import { DOOR_CONFIG, PADLOCK_CONFIGS, PLAYER_CONFIG } from '../config.js';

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

//AI Generate buatkan pintu yang seram tapi resolusi dan qualitynya tidak terlalu tinggi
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

//ai Modify - Buatkan model 3D gembok (padlock) low-poly dengan warna sesuai kunci yang menempel di pintu
function createLowPolyPadlock(colorHex) {
  const padlockGroup = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.42,
    metalness: 0.72,
    flatShading: true,
  });
  const shackleMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.45,
    metalness: 0.78,
    flatShading: true,
  });
  const keyholeMat = new THREE.MeshStandardMaterial({
    color: 0x09090b,
    roughness: 1.0,
    metalness: 0.0,
    flatShading: true,
  });

  // Badan gembok
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.12, 0.1), bodyMat);
  padlockGroup.add(body);

  // Lubang kunci pada sisi depan gembok
  const keyhole = new THREE.Mesh(
    new THREE.BoxGeometry(0.056, 0.044, 0.018),
    keyholeMat
  );
  keyhole.position.set(0, -0.01, 0);
  padlockGroup.add(keyhole);

  // Lengkungan shackle gembok di bagian atas (bisa terangkat saat dibuka)
  const shacklePivot = new THREE.Group();
  shacklePivot.position.set(0, 0.06, 0);

  const legGeo = new THREE.CylinderGeometry(0.01, 0.01, 0.065, 6);
  const leftLeg = new THREE.Mesh(legGeo, shackleMat);
  leftLeg.position.set(0, 0.03, -0.03);
  shacklePivot.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, shackleMat);
  rightLeg.position.set(0, 0.03, 0.03);
  shacklePivot.add(rightLeg);

  const topBar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.01, 0.01, 0.075, 6),
    shackleMat
  );
  topBar.rotation.x = Math.PI / 2;
  topBar.position.set(0, 0.062, 0);
  shacklePivot.add(topBar);

  padlockGroup.add(shacklePivot);

  return { padlockGroup, shacklePivot };
}

//AI Generate buatkan pintu yang seram tapi resolusi dan qualitynya tidak terlalu tinggi
//ai Modify - Pasang tembok, 1 pintu horor coklat seram, serta 3 gembok berwarna sesuai kunci yang harus dibuka satu per satu
export function loadHorrorDoor(scene) {
  const wallColliders = buildDoorWall(scene);
  buildDoorFrame(scene);

  const { wallX, wallDepth, doorCenterZ, doorWidth, doorHeight } = DOOR_CONFIG;
  const frameInset = 0.06;
  const leafWidth = doorWidth - frameInset * 2;
  const leafHeight = doorHeight - frameInset;

  // Lampu horor redup berkedip di depan pintu agar suasana mencekam & 3 gembok terlihat jelas
  const doorLight = new THREE.PointLight(0xd8b48a, 1.6, 5.5, 1.7);
  doorLight.position.set(wallX - 1.35, 2.25, doorCenterZ);
  scene.add(doorLight);

  const hingePivot = new THREE.Group();
  hingePivot.position.set(wallX, 0, doorCenterZ - leafWidth / 2);

  const { doorGroup, hitbox } = createLowPolyBrownDoor(leafWidth, leafHeight);
  hingePivot.add(doorGroup);
  scene.add(hingePivot);

  // Pasang 3 gembok berwarna di sisi depan daun pintu (menempel dekat tepi kunci pintu)
  const padlocks = [];
  const padlockHitboxes = [];
  const bracketMat = new THREE.MeshStandardMaterial({
    color: 0x1f242d,
    roughness: 0.85,
    metalness: 0.55,
    flatShading: true,
  });

  for (const cfg of PADLOCK_CONFIGS) {
    // Pengait besi tempat gembok menempel di pintu
    const bracket = new THREE.Mesh(
      new THREE.BoxGeometry(0.032, 0.04, 0.04),
      bracketMat
    );
    bracket.position.set(-0.046, cfg.y + 0.085, leafWidth - 0.16);
    doorGroup.add(bracket);

    const { padlockGroup, shacklePivot } = createLowPolyPadlock(cfg.color);
    padlockGroup.position.set(-0.062, cfg.y, leafWidth - 0.16);
    doorGroup.add(padlockGroup);

    const padHitbox = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 6, 6),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    padlockGroup.add(padHitbox);

    const entry = {
      config: cfg,
      group: padlockGroup,
      shacklePivot,
      hitbox: padHitbox,
      state: 'locked', // 'locked' | 'unlocking' | 'removed'
      unlockTimer: 0,
      velY: 0,
    };

    padHitbox.userData.padlockEntry = entry;
    padlocks.push(entry);
    padlockHitboxes.push(padHitbox);
  }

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
  const highlightVec = new THREE.Vector3();

  //ai Modify - Hitung jumlah gembok yang masih terkunci di pintu
  function getLockedCount() {
    return padlocks.filter((p) => p.state === 'locked').length;
  }

  //ai Modify - Ambil gembok terkunci pertama (atau yang cocok dengan kunci yang dimiliki pemain)
  function findMatchingOrFirstLocked(ownedKeyIds) {
    if (ownedKeyIds && ownedKeyIds.size > 0) {
      const matched = padlocks.find(
        (p) => p.state === 'locked' && ownedKeyIds.has(p.config.keyId)
      );
      if (matched) return matched;
    }
    return padlocks.find((p) => p.state === 'locked') || null;
  }

  return {
    totalPadlocks: padlocks.length,

    getLockedCount,

    //ai Modify - Cek apakah pintu kayu sedang terbuka
    isOpen() {
      return isOpen;
    },

    //ai Modify - Kembalikan collider tembok serta pintu jika pintu masih tertutup atau terkunci
    getColliders() {
      if (isOpen && Math.abs(currentAngle) > Math.PI / 4) {
        return wallColliders;
      }
      return [...wallColliders, doorCollider];
    },

    //ai Modify - Deteksi apakah pemain membidik gembok spesifik atau pintu horor coklat
    findTarget(camera, ownedKeyIds) {
      raycaster.setFromCamera(screenCenter, camera);
      raycaster.far = PLAYER_CONFIG.interactDistance;

      if (getLockedCount() > 0) {
        const padHits = raycaster.intersectObjects(padlockHitboxes, false);
        for (const hit of padHits) {
          const entry = hit.object.userData.padlockEntry;
          if (entry && entry.state === 'locked') {
            return { kind: 'padlock', padlock: entry };
          }
        }
      }

      const doorHits = raycaster.intersectObject(hitbox, false);
      if (doorHits.length > 0) {
        if (getLockedCount() > 0) {
          return {
            kind: 'padlock',
            padlock: findMatchingOrFirstLocked(ownedKeyIds),
          };
        }
        return { kind: 'door' };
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
          if (getLockedCount() > 0) {
            return {
              kind: 'padlock',
              padlock: findMatchingOrFirstLocked(ownedKeyIds),
            };
          }
          return { kind: 'door' };
        }
      }

      return null;
    },

    //ai Modify - Buka satu gembok jika pemain memiliki kunci dengan warna yang sesuai
    unlockPadlock(padlockEntry) {
      if (!padlockEntry || padlockEntry.state !== 'locked') return false;
      padlockEntry.state = 'unlocking';
      padlockEntry.unlockTimer = 0;
      padlockEntry.velY = 0.3;
      return true;
    },

    //ai Modify - Sorot gembok yang sedang dibidik pemain
    setHighlightedPadlock(targetPadlock) {
      for (const pad of padlocks) {
        if (pad.state !== 'locked') continue;
        const scale = pad === targetPadlock ? 1.24 : 1.0;
        highlightVec.setScalar(scale);
        pad.group.scale.lerp(highlightVec, 0.35);
      }
    },

    //ai Modify - Buka atau tutup pintu coklat saat semua gembok sudah terbuka
    toggle() {
      if (getLockedCount() > 0) return false;
      isOpen = !isOpen;
      targetAngle = isOpen ? Math.PI / 2 : 0;
      return isOpen;
    },

    //ai Modify - Animasikan pembukaan gembok jatuh, engsel pintu berderit, serta kedipan lampu horor
    update(deltaSeconds) {
      eerieTime += deltaSeconds;

      // Animasi gembok yang baru dibuka: shackle terbuka lalu jatuh lepas dari pintu
      for (const pad of padlocks) {
        if (pad.state !== 'unlocking') continue;
        pad.unlockTimer += deltaSeconds;

        if (pad.unlockTimer < 0.25) {
          const t = pad.unlockTimer / 0.25;
          pad.shacklePivot.position.y = 0.06 + t * 0.035;
          pad.shacklePivot.rotation.y = t * 0.7;
        } else {
          pad.velY -= 9.5 * deltaSeconds;
          pad.group.position.y += pad.velY * deltaSeconds;
          pad.group.position.x -= 0.45 * deltaSeconds;
          pad.group.rotation.z += 4.2 * deltaSeconds;

          if (pad.group.position.y <= 0.06) {
            pad.state = 'removed';
            pad.group.visible = false;
            doorGroup.remove(pad.group);
          }
        }
      }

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
